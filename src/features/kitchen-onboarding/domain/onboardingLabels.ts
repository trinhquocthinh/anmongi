import type { DishRole, Region } from "@trinhquocthinh/contracts";

export const REGION_OPTIONS: ReadonlyArray<{ value: Region; label: string }> = [
  { value: "SOUTH", label: "Miền Nam" },
  { value: "NORTH", label: "Miền Bắc" },
  { value: "CENTRAL", label: "Miền Trung" },
  { value: "MIXED", label: "Pha trộn" },
];

export const DISH_ROLE_OPTIONS: ReadonlyArray<{
  value: DishRole;
  label: string;
}> = [
  { value: "MAIN", label: "Món mặn" },
  { value: "SIDE_SOUP_VEG", label: "Canh, rau" },
];

export const ALLERGY_DISCLAIMER_TEXT =
  "Mục 'không ăn' thể hiện sở thích ăn uống. Nếu trong nhà có người dị ứng thực phẩm, người nấu vẫn phải tự kiểm tra từng món.";
