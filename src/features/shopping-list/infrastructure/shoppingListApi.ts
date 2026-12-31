import {
  addShoppingItemSchema,
  deleteShoppingItemHeaderSchema,
  setShoppingItemBoughtSchema,
  shoppingListResponseSchema,
  storeFromBoughtSchema,
  storeFromBoughtResponseSchema,
  supplyNeedDtoSchema,
} from "@trinhquocthinh/contracts";
import type { HttpRequestFn } from "../../../shared/api/httpClient";
import type { ShoppingListApi } from "../application/shoppingListPort";

const ITEMS_PATH = "/api/v1/kitchen/shopping-items";
export function createShoppingListApi(request: HttpRequestFn): ShoppingListApi {
  return {
    getShoppingList: (signal) =>
      request({
        path: ITEMS_PATH,
        schema: shoppingListResponseSchema,
        ...(signal !== undefined ? { signal } : {}),
      }),
    addShoppingItem: async (body) =>
      request({
        path: ITEMS_PATH,
        method: "POST",
        body: addShoppingItemSchema.parse(body),
        schema: supplyNeedDtoSchema,
      }),
    markShoppingItemBought: async (id, body) =>
      request({
        path: `${ITEMS_PATH}/${encodeURIComponent(id)}/bought`,
        method: "POST",
        body: setShoppingItemBoughtSchema.parse(body),
        schema: supplyNeedDtoSchema,
      }),
    deleteShoppingItem: async (id, commandId) =>
      request({
        path: `${ITEMS_PATH}/${encodeURIComponent(id)}`,
        method: "DELETE",
        headers: deleteShoppingItemHeaderSchema.parse({
          "x-client-command-id": commandId,
        }),
        schema: supplyNeedDtoSchema,
      }),
    storeFromBought: async (body) =>
      request({
        path: "/api/v1/kitchen/pantry-lots/store-from-bought",
        method: "POST",
        body: storeFromBoughtSchema.parse(body),
        schema: storeFromBoughtResponseSchema,
      }),
  };
}
