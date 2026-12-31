import { randomUUID } from "node:crypto";
import * as c from "@trinhquocthinh/contracts";
import { cleanSingleLineText } from "../src/shared/utils/prefill/cleanSingleLineText";
import { MockError, parse } from "./errors";
import { createLot } from "./pantryRoutes";
import type { MockState } from "./state";
export function shoppingList(state: MockState) {
  const blank = () => ({
    MEAT_SEAFOOD: [],
    VEG_HERB: [],
    CHILLED_EGG_TOFU: [],
    DRY_SEASONING: [],
    OTHER: [],
  });
  const result: c.ShoppingListResponse = {
    toBuy: blank(),
    inStockCheck: blank(),
    boughtPendingStore: [],
  };
  for (const item of state.shoppingItems) {
    if (item.status === "OPEN")
      result[item.pantryStockBadge === "NONE" ? "toBuy" : "inStockCheck"][
        item.aisle
      ].push(item);
    else if (item.status === "BOUGHT" && !item.storedLotId)
      result.boughtPendingStore.push(item);
  }
  return c.shoppingListResponseSchema.parse(result);
}
function addItem(state: MockState, body: unknown) {
  const input = parse(c.addShoppingItemSchema, body);
  const label = cleanSingleLineText(input.label, Infinity);
  if (!label) throw new MockError("ERR_SUPPLY_LABEL_REQUIRED");
  if (label.length > 200) throw new MockError("ERR_VALIDATION");
  const normalizedKey = label.toLocaleLowerCase("vi");
  const existing = state.shoppingItems.find(
    (i) => i.status === "OPEN" && i.normalizedKey === normalizedKey,
  );
  if (existing) return existing;
  const item = c.supplyNeedDtoSchema.parse({
    id: randomUUID(),
    label,
    normalizedKey,
    ingredientId: input.ingredientId ?? null,
    aisle: input.aisle ?? "OTHER",
    status: "OPEN",
    sourceRefs: [{ kind: input.sourceKind }],
    totalServingsForMain: null,
    pantryStockBadge: "NONE",
    hasUseSoonLot: false,
    storedLotId: null,
    isStorableCategory: false,
    defaultCategoryCode: null,
    defaultStorageZone: null,
    defaultLotSize: null,
  });
  state.shoppingItems.push(item);
  return item;
}
function findItem(state: MockState, id: string) {
  const item = state.shoppingItems.find((i) => i.id === id);
  if (!item) throw new MockError("ERR_NOT_FOUND");
  return item;
}
function storeBought(state: MockState, body: unknown) {
  const input = parse(c.storeFromBoughtSchema, body);
  const ids = input.items.map((i) => i.supplyNeedId);
  if (new Set(ids).size !== ids.length)
    throw new MockError("ERR_DUPLICATE_BATCH_ITEM");
  const staged: MockState = { ...state, lots: [] };
  const createdLots = input.items.map((row) => {
    const item = findItem(state, row.supplyNeedId);
    if (item.storedLotId) throw new MockError("ERR_BOUGHT_ITEM_ALREADY_STORED");
    if (item.status !== "BOUGHT") throw new MockError("ERR_INVALID_STATE");
    const categoryCode = row.categoryCodeOverride ?? item.defaultCategoryCode;
    if (!categoryCode) throw new MockError("ERR_INVALID_SHELF_LIFE_CATEGORY");
    const lot = createLot(staged, {
      clientCommandId: input.clientCommandId,
      label: item.label,
      ingredientId: item.ingredientId ?? undefined,
      categoryCode,
      storageZone:
        row.storageZoneOverride ?? item.defaultStorageZone ?? undefined,
      lotSize: row.lotSizeOverride ?? item.defaultLotSize ?? undefined,
      packageExpiryDate: row.packageExpiryDate,
    });
    lot.sourceSupplyNeedId = item.id;
    return lot;
  });
  for (const lot of createdLots)
    findItem(state, lot.sourceSupplyNeedId!).storedLotId = lot.id;
  state.lots.push(...createdLots);
  return c.storeFromBoughtResponseSchema.parse({
    createdLots,
    openDefrostReminder: state.queue.openDefrostReminder,
  });
}
export function shoppingWrite(
  state: MockState,
  method: string,
  parts: string[],
  body: unknown,
  headers: Record<string, unknown>,
) {
  const path = parts.join("/");
  if (method === "POST" && path === "pantry-lots/store-from-bought")
    return storeBought(state, body);
  if (parts[0] !== "shopping-items") return;
  if (method === "POST" && parts.length === 1) return addItem(state, body);
  if (
    parts.length !== 2 &&
    !(method === "POST" && parts.length === 3 && parts[2] === "bought")
  )
    return;
  if (method !== "DELETE" && method !== "POST") return;
  if (method === "DELETE") parse(c.deleteShoppingItemHeaderSchema, headers);
  else parse(c.setShoppingItemBoughtSchema, body);
  const item = findItem(state, parts[1] ?? "");
  if (item.status !== "OPEN") throw new MockError("ERR_INVALID_STATE");
  if (method === "DELETE")
    state.shoppingItems = state.shoppingItems.filter(
      (row) => row.id !== item.id,
    );
  else item.status = "BOUGHT";
  return c.supplyNeedDtoSchema.parse(item);
}
