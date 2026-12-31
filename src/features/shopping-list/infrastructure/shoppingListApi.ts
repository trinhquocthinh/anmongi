import { captureWrite } from "../../../shared/offline/captureAction";
import {
  procurementCaptureCommandSchema,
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
function createShoppingReads(
  request: HttpRequestFn,
): Pick<ShoppingListApi, "getShoppingList" | "deleteShoppingItem"> {
  return {
    getShoppingList: (signal) =>
      request({
        path: ITEMS_PATH,
        schema: shoppingListResponseSchema,
        ...(signal !== undefined ? { signal } : {}),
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
  };
}

export function createShoppingListApi(request: HttpRequestFn): ShoppingListApi {
  return {
    ...createShoppingReads(request),
    addShoppingItem: async ({ clientCommandId, ...payload }) =>
      captureWrite(
        {
          type: "SHOPPING_ITEM_ADD",
          payload,
          clientCommandId,
          label: `Thêm ${payload.label} vào danh sách đi chợ`,
        },
        () =>
          request({
            path: ITEMS_PATH,
            method: "POST",
            body: addShoppingItemSchema.parse({ ...payload, clientCommandId }),
            schema: supplyNeedDtoSchema,
          }),
      ),
    markShoppingItemBought: async (id, body) =>
      captureWrite(
        {
          type: "SHOPPING_ITEM_SET_BOUGHT",
          payload: { itemId: id },
          clientCommandId: body.clientCommandId,
          label: "Đánh dấu đã mua",
        },
        () =>
          request({
            path: `${ITEMS_PATH}/${encodeURIComponent(id)}/bought`,
            method: "POST",
            body: setShoppingItemBoughtSchema.parse(body),
            schema: supplyNeedDtoSchema,
          }),
      ),
    storeFromBought: async ({ clientCommandId, ...payload }) =>
      captureWrite(
        {
          type: "LOT_STORE_FROM_BOUGHT",
          payload:
            procurementCaptureCommandSchema.options[2].shape.payload.parse(
              payload,
            ),
          clientCommandId,
          label: "Cất đồ đã mua vào Tủ lạnh",
        },
        () =>
          request({
            path: "/api/v1/kitchen/pantry-lots/store-from-bought",
            method: "POST",
            body: storeFromBoughtSchema.parse({ ...payload, clientCommandId }),
            schema: storeFromBoughtResponseSchema,
          }),
      ),
  };
}
