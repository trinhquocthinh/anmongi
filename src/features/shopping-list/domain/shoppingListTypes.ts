import type { AddShoppingItemInput } from "@trinhquocthinh/contracts";

export type {
  ShoppingListResponse,
  SupplyNeedDto,
} from "@trinhquocthinh/contracts";
export type AddShoppingItemDraft = Omit<
  AddShoppingItemInput,
  "clientCommandId" | "sourceKind"
> & {
  sourceKind?: AddShoppingItemInput["sourceKind"];
};
