import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import type { StoreFromBoughtResponse } from "@trinhquocthinh/contracts";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "../../pantry-lots/application/pantryLotsPort";
import {
  toStoreFromBoughtItems,
  validateStoreBoughtDraft,
  type StoreBoughtDraft,
} from "../domain/storeBoughtDraft";
import {
  SHOPPING_LIST_QUERY_KEY,
  type ShoppingListApi,
} from "./shoppingListPort";
import { useShoppingCommand } from "./useShoppingCommand";

const STORE_QUERY_KEYS = [
  SHOPPING_LIST_QUERY_KEY,
  KITCHEN_STATUS_QUERY_KEY,
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
  DEFROST_REMINDER_QUERY_KEY,
];
export function useStoreFromBought(
  api: ShoppingListApi,
  { isReadOnly = false } = {},
) {
  const command = useShoppingCommand<StoreFromBoughtResponse | SavedLocally>(
    STORE_QUERY_KEYS,
    isReadOnly,
  );
  const submitStoreFromBought = async (draft: StoreBoughtDraft) => {
    if (!validateStoreBoughtDraft(draft).canSubmit) {
      command.setErrorMessage(
        "Vui lòng chọn từ 1 đến 50 mục và chọn nhóm cho từng mục.",
      );
      return null;
    }
    try {
      const items = toStoreFromBoughtItems(draft);
      return await command.execute({
        signature: JSON.stringify(items),
        send: (clientCommandId) =>
          api.storeFromBought({ clientCommandId, items }),
      });
    } catch {
      command.setErrorMessage(
        "Vui lòng kiểm tra nhóm, ngăn, cỡ lô và hạn trên bao bì.",
      );
      return null;
    }
  };
  return {
    submitStoreFromBought,
    isSubmitting: command.isSubmitting,
    errorMessage: command.errorMessage,
    resetError: command.resetError,
  };
}
