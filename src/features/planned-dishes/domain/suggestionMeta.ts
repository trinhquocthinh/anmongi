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

export type SuggestionRoleFilter = "ALL" | DishRole;

export const SUGGESTION_ROLE_OPTIONS: ReadonlyArray<{
  value: SuggestionRoleFilter;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "MAIN", label: "Món mặn" },
  { value: "SIDE_SOUP_VEG", label: "Canh, rau" },
];

export interface GroupedPrepMismatch {
  memberId: string;
  displayName: string;
  missingLabels: string[];
}

export function getDishRoleLabel(role: DishRole): string {
  return role === "MAIN" ? "Món mặn" : "Canh, rau";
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
