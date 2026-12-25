import type {
  CookMethod,
  DishRole,
  PrepTag,
  Region,
} from "@trinhquocthinh/contracts";

export const REGION_OPTIONS: ReadonlyArray<{ value: Region; label: string }> = [
  { value: "SOUTH", label: "Miền Nam" },
  { value: "NORTH", label: "Miền Bắc" },
  { value: "CENTRAL", label: "Miền Trung" },
  { value: "MIXED", label: "Pha trộn" },
];

export const PREP_TAG_OPTIONS: ReadonlyArray<{
  value: PrepTag;
  label: string;
}> = [
  { value: "SOFT", label: "Mềm" },
  { value: "MILD", label: "Nhạt" },
  { value: "NON_SPICY", label: "Không cay" },
  { value: "LOW_OIL", label: "Ít dầu" },
];

export const COOK_METHOD_OPTIONS: ReadonlyArray<{
  value: CookMethod;
  label: string;
}> = [
  { value: "BRAISE", label: "Kho / Rim" },
  { value: "STIR_FRY", label: "Xào" },
  { value: "FRY_PAN", label: "Chiên / Áp chảo" },
  { value: "BOIL_STEAM", label: "Luộc / Hấp" },
  { value: "SOUP", label: "Canh" },
  { value: "GRILL_ROAST", label: "Nướng" },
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
