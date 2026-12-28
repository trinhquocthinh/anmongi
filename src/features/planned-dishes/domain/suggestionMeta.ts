import type {
  CookMethod,
  DishRole,
  PrepTag,
  SuggestionItemDto,
} from "@trinhquocthinh/contracts";
import {
  COOK_METHOD_OPTIONS,
  PREP_TAG_OPTIONS,
} from "../../../shared/constants/dishLabels";

export type SuggestionRoleFilter = "ALL" | DishRole | "RESCUE";

export const SUGGESTION_ROLE_OPTIONS: ReadonlyArray<{
  value: SuggestionRoleFilter;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "MAIN", label: "Món mặn" },
  { value: "SIDE_SOUP_VEG", label: "Canh / Rau" },
  { value: "RESCUE", label: "Giải cứu tủ lạnh" },
];

const SEED_IMAGE_ALIASES: Record<string, string> = {
  dish_seed_canh_chua: "dish_seed_canh_chua_ca",
  dish_seed_dau_hu: "dish_seed_dau_sot_ca",
  dish_seed_rau_xao: "dish_seed_cai_thia_xao",
};

export function isPantryRescueReason(code: string): boolean {
  return (
    code === "PANTRY_USE_SOON" ||
    code === "PANTRY_STORED" ||
    code === "USE_SOON"
  );
}

export function isPantryRescueItem(item: SuggestionItemDto): boolean {
  return item.reasons.some((reason) => isPantryRescueReason(reason.code));
}

export function getDishImageSrc(dishId: string): string | null {
  if (!dishId.startsWith("dish_seed_")) return null;
  const resolved = SEED_IMAGE_ALIASES[dishId] ?? dishId;
  return `/dish-images/${resolved}.webp`;
}

export interface GroupedPrepMismatch {
  memberId: string;
  displayName: string;
  missingLabels: string[];
}

export function getDishRoleLabel(role: DishRole): string {
  return role === "MAIN" ? "Món mặn" : "Canh / Rau";
}

export function findCookMethodLabel(
  cookMethod: CookMethod | null,
): string | null {
  if (!cookMethod) return null;
  return (
    COOK_METHOD_OPTIONS.find((opt) => opt.value === cookMethod)?.label ?? null
  );
}

function findPrepTagLabel(tag: PrepTag): string {
  return PREP_TAG_OPTIONS.find((opt) => opt.value === tag)?.label ?? tag;
}

export function groupPrepMismatches(
  mismatches: SuggestionItemDto["prepMismatches"],
): GroupedPrepMismatch[] {
  const byMember = new Map<string, GroupedPrepMismatch>();
  for (const entry of mismatches) {
    const label = findPrepTagLabel(entry.missingTag);
    const existing = byMember.get(entry.memberId);
    if (existing) {
      if (!existing.missingLabels.includes(label)) {
        existing.missingLabels.push(label);
      }
    } else {
      byMember.set(entry.memberId, {
        memberId: entry.memberId,
        displayName: entry.displayName,
        missingLabels: [label],
      });
    }
  }
  return Array.from(byMember.values());
}

export function getTopReasons(
  reasons: SuggestionItemDto["reasons"],
): SuggestionItemDto["reasons"] {
  return reasons.slice(0, 3);
}
