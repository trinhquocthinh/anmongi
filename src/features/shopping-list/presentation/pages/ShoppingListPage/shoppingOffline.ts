import { useOfflineQueue } from "../../../../../shared/offline/useOfflineQueue";
import type { ShoppingListResponse } from "@trinhquocthinh/contracts";
import { overlayShoppingQueue } from "./shoppingOverlay";

export function useShoppingOverlay(data: ShoppingListResponse | null) {
  const { records } = useOfflineQueue();
  return {
    ...overlayShoppingQueue(data, records),
    hasQueued: records.length > 0,
  };
}
