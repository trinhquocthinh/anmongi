import type { ShoppingAisle } from "@trinhquocthinh/contracts";
export const SHOPPING_AISLE_ORDER = [
  "MEAT_SEAFOOD",
  "VEG_HERB",
  "CHILLED_EGG_TOFU",
  "DRY_SEASONING",
  "OTHER",
] as const;
export const SHOPPING_AISLE_LABELS: Readonly<Record<ShoppingAisle, string>> = {
  MEAT_SEAFOOD: "Thịt, cá & hải sản",
  VEG_HERB: "Rau, củ & rau thơm",
  CHILLED_EGG_TOFU: "Trứng, đậu phụ & đồ mát",
  DRY_SEASONING: "Đồ khô & gia vị",
  OTHER: "Mục khác",
};
