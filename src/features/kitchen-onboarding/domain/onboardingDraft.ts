import type {
  CookMethod,
  DishDto,
  KitchenProfileResponse,
  MemberPreferenceDto,
  PrepTag,
  Region,
} from "@trinhquocthinh/contracts";

export interface OnboardingDraft {
  region: Region;
  defaultServings: number;
  favoriteDishIds: string[];
  members: MemberPreferenceDto[];
}

function cloneMember(member: MemberPreferenceDto): MemberPreferenceDto {
  return {
    ...member,
    prepTags: [...member.prepTags],
    likedCookMethods: [...member.likedCookMethods],
    likedIngredientIds: [...member.likedIngredientIds],
    dislikedIngredientIds: [...member.dislikedIngredientIds],
  };
}

export function createInitialDraft(
  profileRes: KitchenProfileResponse,
  membersRes: { members: readonly MemberPreferenceDto[] },
): OnboardingDraft {
  if (profileRes.profile === null) {
    return {
      region: "MIXED",
      defaultServings: 2,
      favoriteDishIds: [],
      members: membersRes.members.map(cloneMember),
    };
  }
  return {
    region: profileRes.profile.region,
    defaultServings: profileRes.profile.defaultServings,
    favoriteDishIds: [...profileRes.favoriteDishIds],
    members: membersRes.members.map(cloneMember),
  };
}

export function stepServings(current: number, delta: -1 | 1): number {
  return Math.max(1, current + delta);
}

function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function updateMember(
  draft: OnboardingDraft,
  memberId: string,
  updater: (member: MemberPreferenceDto) => MemberPreferenceDto,
): OnboardingDraft {
  return {
    ...draft,
    members: draft.members.map((member) =>
      member.memberId === memberId ? updater(member) : member,
    ),
  };
}

export function toggleMemberPrepTag(
  draft: OnboardingDraft,
  memberId: string,
  tag: PrepTag,
): OnboardingDraft {
  return updateMember(draft, memberId, (member) => ({
    ...member,
    prepTags: toggleValue(member.prepTags, tag),
  }));
}

export function toggleMemberCookMethod(
  draft: OnboardingDraft,
  memberId: string,
  method: CookMethod,
): OnboardingDraft {
  return updateMember(draft, memberId, (member) => ({
    ...member,
    likedCookMethods: toggleValue(member.likedCookMethods, method),
  }));
}

export function toggleMemberLikedIngredient(
  draft: OnboardingDraft,
  memberId: string,
  ingredientId: string,
): OnboardingDraft {
  return updateMember(draft, memberId, (member) => {
    if (member.dislikedIngredientIds.includes(ingredientId)) {
      return member;
    }
    return {
      ...member,
      likedIngredientIds: toggleValue(member.likedIngredientIds, ingredientId),
    };
  });
}

export function toggleMemberDislikedIngredient(
  draft: OnboardingDraft,
  memberId: string,
  ingredientId: string,
): OnboardingDraft {
  return updateMember(draft, memberId, (member) => {
    if (member.likedIngredientIds.includes(ingredientId)) {
      return member;
    }
    return {
      ...member,
      dislikedIngredientIds: toggleValue(
        member.dislikedIngredientIds,
        ingredientId,
      ),
    };
  });
}

export function toggleFavoriteDish(
  draft: OnboardingDraft,
  dishId: string,
): OnboardingDraft {
  return {
    ...draft,
    favoriteDishIds: toggleValue(draft.favoriteDishIds, dishId),
  };
}

function sortedUnique(items: readonly string[]): string[] {
  return Array.from(new Set(items)).sort();
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  const left = sortedUnique(a);
  const right = sortedUnique(b);
  if (left.length !== right.length) {
    return false;
  }
  return left.every((value, idx) => value === right[idx]);
}

export function findChangedMembers(
  draftMembers: readonly MemberPreferenceDto[],
  savedMembers: readonly MemberPreferenceDto[],
): MemberPreferenceDto[] {
  const savedMap = new Map(savedMembers.map((m) => [m.memberId, m]));
  return draftMembers.filter((current) => {
    const saved = savedMap.get(current.memberId);
    if (!saved) {
      return true;
    }
    return (
      !sameSet(current.prepTags, saved.prepTags) ||
      !sameSet(current.likedCookMethods, saved.likedCookMethods) ||
      !sameSet(current.likedIngredientIds, saved.likedIngredientIds) ||
      !sameSet(current.dislikedIngredientIds, saved.dislikedIngredientIds)
    );
  });
}

export function hasFavoriteDishesChanged(
  draftFavorites: readonly string[],
  savedFavorites: readonly string[],
): boolean {
  return !sameSet(draftFavorites, savedFavorites);
}

export function filterValidFavoriteDishIds(
  favoriteDishIds: readonly string[],
  dishes: readonly DishDto[],
): string[] {
  const validIds = new Set(dishes.map((dish) => dish.id));
  return favoriteDishIds.filter((id) => validIds.has(id));
}

export function resolveReturnPath(state: unknown): string {
  if (typeof state === "object" && state !== null && "from" in state) {
    const candidate = (state as { from?: unknown }).from;
    if (
      typeof candidate === "string" &&
      candidate.startsWith("/") &&
      !candidate.startsWith("//") &&
      !candidate.startsWith("/\\")
    ) {
      return candidate;
    }
  }
  return "/planned-dishes";
}
