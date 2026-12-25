import type { CookMethod, PrepTag } from "@trinhquocthinh/contracts";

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
