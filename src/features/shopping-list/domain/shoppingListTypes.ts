import type { AddShoppingItemInput } from "@trinhquocthinh/contracts";

export type { ShoppingListResponse } from "@trinhquocthinh/contracts";
export type AddShoppingItemDraft = Omit<
  AddShoppingItemInput,
  "clientCommandId" | "sourceKind"
> & {
  sourceKind?: AddShoppingItemInput["sourceKind"];
};
