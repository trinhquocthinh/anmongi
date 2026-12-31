import type {
  ShoppingListResponse,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
import type { QueueRecord } from "../../../../../shared/offline/indexedDbQueue";

const emptyAisles = () => ({
  MEAT_SEAFOOD: [],
  VEG_HERB: [],
  CHILLED_EGG_TOFU: [],
  DRY_SEASONING: [],
  OTHER: [],
});

function localItem(
  command: Extract<QueueRecord["command"], { type: "SHOPPING_ITEM_ADD" }>,
): SupplyNeedDto {
  const p = command.payload;
  return {
    id: command.clientCommandId,
    label: p.label,
    normalizedKey: p.label,
    ingredientId: p.ingredientId ?? null,
    aisle: p.aisle ?? "OTHER",
    status: "OPEN",
    sourceRefs: [],
    totalServingsForMain: null,
    pantryStockBadge: "NONE",
    hasUseSoonLot: false,
    storedLotId: null,
    isStorableCategory: false,
    defaultCategoryCode: null,
    defaultStorageZone: null,
    defaultLotSize: null,
  };
}

export function overlayShoppingQueue(
  data: ShoppingListResponse | null,
  records: readonly QueueRecord[],
) {
  const result: ShoppingListResponse = structuredClone(
    data ?? {
      toBuy: emptyAisles(),
      inStockCheck: emptyAisles(),
      boughtPendingStore: [],
    },
  );
  const pendingIds = new Set<string>();
  const localIds = new Set<string>();
  for (const { command, state } of records) {
    if (state !== "PENDING") continue;
    if (command.type === "SHOPPING_ITEM_ADD") {
      const item = localItem(command);
      result.toBuy[item.aisle].push(item);
      pendingIds.add(item.id);
      localIds.add(item.id);
    }
    if (command.type === "SHOPPING_ITEM_SET_BOUGHT") {
      const id = command.payload.itemId;
      pendingIds.add(id);
      for (const band of [result.toBuy, result.inStockCheck]) {
        for (const aisle of Object.keys(band) as (keyof typeof band)[]) {
          const item = band[aisle].find((row) => row.id === id);
          if (item) {
            band[aisle] = band[aisle].filter((row) => row.id !== id);
            result.boughtPendingStore.push({ ...item, status: "BOUGHT" });
          }
        }
      }
    }
    if (command.type === "LOT_STORE_FROM_BOUGHT") {
      for (const { supplyNeedId } of command.payload.items) {
        pendingIds.add(supplyNeedId);
        const item = result.boughtPendingStore.find(
          (row) => row.id === supplyNeedId,
        );
        if (item) item.storedLotId = command.clientCommandId;
      }
    }
  }
  return { data: result, pendingIds, localIds };
}
