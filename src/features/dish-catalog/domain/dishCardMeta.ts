import type {
  CookMethod,
  DishSourceType,
  PrepTag,
} from "@trinhquocthinh/contracts";
import {
  COOK_METHOD_OPTIONS,
  PREP_TAG_OPTIONS,
} from "../../../shared/constants/dishLabels";

const COOK_METHOD_MAP = new Map<CookMethod, string>(
  COOK_METHOD_OPTIONS.map((item) => [item.value, item.label]),
);

const PREP_TAG_MAP = new Map<PrepTag, string>(
  PREP_TAG_OPTIONS.map((item) => [item.value, item.label]),
);

export function getDishSourceLabel(sourceType: DishSourceType): string {
  return sourceType === "SEED" ? "Món mồi famizi" : "Món riêng";
}

export function getCookMethodLabel(
  cookMethod: CookMethod | null,
): string | null {
  if (!cookMethod) return null;
  return COOK_METHOD_MAP.get(cookMethod) ?? null;
}

export function getPrepTagLabels(
  prepTags: readonly PrepTag[] | null,
): string[] {
  if (!prepTags || prepTags.length === 0) {
    return ["Chưa gắn nhãn"];
  }
  const labels = prepTags
    .map((tag) => PREP_TAG_MAP.get(tag))
    .filter((label): label is string => Boolean(label));
  return labels.length > 0 ? labels : ["Chưa gắn nhãn"];
}
