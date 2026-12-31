import { describe, expect, it, vi } from "vitest";
import { createHttpClient } from "../../../shared/api/httpClient";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import { createShoppingListApi } from "./shoppingListApi";

const ITEM_ID = "11111111-1111-4111-8111-111111111111";

const SAMPLE_ITEM = {
  id: ITEM_ID,
  label: "Hạt cá hồi",
  normalizedKey: "hạt cá hồi",
  ingredientId: null,
  aisle: "OTHER" as const,
  status: "OPEN" as const,
  sourceRefs: [{ kind: "PREFILL_DRAFT" as const }],
  totalServingsForMain: null,
  pantryStockBadge: "NONE" as const,
  hasUseSoonLot: false,
  storedLotId: null,
  isStorableCategory: false,
  defaultCategoryCode: null,
  defaultStorageZone: null,
  defaultLotSize: null,
};

const EMPTY_LIST = {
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

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createShoppingListApi", () => {
  it("gọi GET /api/v1/kitchen/shopping-items và kiểm tra schema", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonRes(200, EMPTY_LIST));
    const api = createShoppingListApi(createHttpClient({ fetch: fetchMock }));

    const result = await api.getShoppingList();
    expect(result).toEqual(EMPTY_LIST);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/kitchen/shopping-items",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("gọi POST /api/v1/kitchen/shopping-items và chặn trường giá tiền theo BR-044", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonRes(201, SAMPLE_ITEM));
    const api = createShoppingListApi(createHttpClient({ fetch: fetchMock }));
    const commandId = createUuidV7();

    const created = await api.addShoppingItem({
      clientCommandId: commandId,
      label: "Hạt cá hồi",
      aisle: "OTHER",
      sourceKind: "PREFILL_DRAFT",
    });
    expect(created).toEqual(SAMPLE_ITEM);

    await expect(
      api.addShoppingItem({
        clientCommandId: commandId,
        label: "Hạt cá hồi",
        sourceKind: "MANUAL",
        price: 50000,
      } as never),
    ).rejects.toThrow();
  });

  it("gọi POST bought và DELETE gửi header X-Client-Command-Id", async () => {
    const boughtItem = { ...SAMPLE_ITEM, status: "BOUGHT" as const };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonRes(200, boughtItem))
      .mockResolvedValueOnce(jsonRes(200, SAMPLE_ITEM));
    const api = createShoppingListApi(createHttpClient({ fetch: fetchMock }));
    const cmd1 = createUuidV7();
    const cmd2 = createUuidV7();

    const bought = await api.markShoppingItemBought(ITEM_ID, {
      clientCommandId: cmd1,
    });
    expect(bought).toMatchObject({ status: "BOUGHT" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/v1/kitchen/shopping-items/${ITEM_ID}/bought`,
    );

    const deleted = await api.deleteShoppingItem(ITEM_ID, cmd2);
    expect(deleted.id).toBe(ITEM_ID);
    const [deleteUrl, deleteInit] = fetchMock.mock.calls[1] ?? [];
    expect(deleteUrl).toBe(`/api/v1/kitchen/shopping-items/${ITEM_ID}`);
    expect(deleteInit?.method).toBe("DELETE");
    const headers = deleteInit?.headers as Record<string, string>;
    expect(
      headers["x-client-command-id"] ?? headers["X-Client-Command-Id"],
    ).toBe(cmd2);
  });

  it("gọi POST /api/v1/kitchen/pantry-lots/store-from-bought và parse kết quả", async () => {
    const responseBody = { createdLots: [], openDefrostReminder: null };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonRes(201, responseBody));
    const api = createShoppingListApi(createHttpClient({ fetch: fetchMock }));
    const cmd = createUuidV7();

    const res = await api.storeFromBought({
      clientCommandId: cmd,
      items: [
        { supplyNeedId: ITEM_ID, categoryCodeOverride: "LEAFY_VEG_TOFU" },
      ],
    });
    expect(res).toEqual(responseBody);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/kitchen/pantry-lots/store-from-bought",
      expect.objectContaining({ method: "POST" }),
    );
  });
  it("từ chối response không đúng contract và payload cất quá 50 mục trước khi fetch", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonRes(200, { toBuy: [] }));
    const api = createShoppingListApi(createHttpClient({ fetch: fetchMock }));
    await expect(api.getShoppingList()).rejects.toThrow();
    fetchMock.mockClear();
    await expect(
      api.storeFromBought({
        clientCommandId: createUuidV7(),
        items: Array.from({ length: 51 }, () => ({ supplyNeedId: ITEM_ID })),
      }),
    ).rejects.toThrow();
    await expect(
      api.deleteShoppingItem(ITEM_ID, "invalid-command-id"),
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
