import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import { useQuery } from "@tanstack/react-query";
import type { SupplyNeedDto } from "@trinhquocthinh/contracts";
import { cleanSingleLineText } from "../../../shared/utils/prefill/cleanSingleLineText";
import type { AddShoppingItemDraft } from "../domain/shoppingListTypes";
import {
  SHOPPING_LIST_QUERY_KEY,
  type ShoppingListApi,
} from "./shoppingListPort";
import { useShoppingCommand } from "./useShoppingCommand";

export function useShoppingList(
  api: ShoppingListApi,
  { isReadOnly = false } = {},
) {
  const query = useQuery({
    queryKey: SHOPPING_LIST_QUERY_KEY,
    queryFn: ({ signal }) => api.getShoppingList(signal),
  });
  const command = useShoppingCommand<SupplyNeedDto | SavedLocally>(
    [SHOPPING_LIST_QUERY_KEY],
    isReadOnly,
  );
  const addItem = async (draft: AddShoppingItemDraft) => {
    const label = cleanSingleLineText(draft.label, Infinity);
    if (!label || label.length > 200) {
      command.setErrorMessage(
        "Vui lòng nhập tên mục cần mua (tối đa 200 ký tự).",
      );
      return null;
    }
    const body = {
      ...draft,
      label,
      aisle: draft.aisle ?? "OTHER",
      sourceKind: draft.sourceKind ?? "MANUAL",
    };
    return command.execute({
      signature: JSON.stringify(["add", body]),
      send: (clientCommandId) =>
        api.addShoppingItem({ ...body, clientCommandId }),
    });
  };
  const markBought = (id: string) =>
    command.execute({
      signature: JSON.stringify(["bought", id]),
      send: (clientCommandId) =>
        api.markShoppingItemBought(id, { clientCommandId }),
    });
  const deleteItem = (id: string) =>
    command.execute({
      signature: JSON.stringify(["delete", id]),
      send: (clientCommandId) => api.deleteShoppingItem(id, clientCommandId),
    });
  return {
    data: query.data ?? null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => query.refetch(),
    addItem,
    markBought,
    deleteItem,
    isSubmitting: command.isSubmitting,
    statusText: command.statusText,
    errorMessage: command.errorMessage,
    resetError: command.resetError,
  };
}
