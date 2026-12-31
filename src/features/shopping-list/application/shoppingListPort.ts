import type { SavedLocally } from "../../../shared/utils/offline/SavedLocally";
import type {
  AddShoppingItemInput,
  ShoppingListResponse,
  StoreFromBoughtInput,
  StoreFromBoughtResponse,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
export { SHOPPING_LIST_QUERY_KEY } from "../../../shared/constants/shoppingListQueryKey";
export interface ShoppingListApi {
  getShoppingList(signal?: AbortSignal): Promise<ShoppingListResponse>;
  addShoppingItem(
    body: AddShoppingItemInput,
  ): Promise<SupplyNeedDto | SavedLocally>;
  markShoppingItemBought(
    itemId: string,
    body: { clientCommandId: string },
  ): Promise<SupplyNeedDto | SavedLocally>;
  deleteShoppingItem(
    itemId: string,
    clientCommandId: string,
  ): Promise<SupplyNeedDto>;
  storeFromBought(
    body: StoreFromBoughtInput,
  ): Promise<StoreFromBoughtResponse | SavedLocally>;
}
