import type {
  DishDto,
  KitchenProfileResponse,
  MemberPreferenceDto,
} from "@trinhquocthinh/contracts";
import { describe, expect, it } from "vitest";
import {
  createInitialDraft,
  filterValidFavoriteDishIds,
  findChangedMembers,
  hasFavoriteDishesChanged,
  resolveReturnPath,
  stepServings,
  toggleFavoriteDish,
  toggleMemberCookMethod,
  toggleMemberDislikedIngredient,
  toggleMemberLikedIngredient,
  toggleMemberPrepTag,
} from "./onboardingDraft";

function makeMember(
  overrides: Partial<MemberPreferenceDto> = {},
): MemberPreferenceDto {
  return {
    memberId: "11111111-1111-4111-8111-111111111111",
    memberKind: "ACCOUNT",
    displayName: "Mẹ",
    prepTags: [],
    likedIngredientIds: [],
    likedCookMethods: [],
    dislikedIngredientIds: [],
    updatedAt: null,
    ...overrides,
  };
}

function makeDish(id: string): DishDto {
  return {
    id,
    sourceType: "SEED",
    catalogVersion: "v1",
    name: `Món ${id}`,
    role: "MAIN",
    regions: ["SOUTH"],
    cookMethod: "BRAISE",
    mainIngredientIds: ["ing_pork"],
    subIngredientIds: [],
    prepTags: [],
    prepAdjustments: [],
    isFavorite: false,
  };
}

describe("onboardingDraft (domain)", () => {
  it("khởi tạo bản nháp mặc định MIXED, 2 phần, 0 món ruột khi profile null", () => {
    const profileRes: KitchenProfileResponse = {
      profile: null,
      favoriteDishIds: [],
    };
    const membersRes = {
      members: [makeMember()],
    };

    const draft = createInitialDraft(profileRes, membersRes);
    expect(draft.region).toBe("MIXED");
    expect(draft.defaultServings).toBe(2);
    expect(draft.favoriteDishIds).toEqual([]);
    expect(draft.members).toHaveLength(1);
  });

  it("tăng giảm số phần không xuống dưới 1", () => {
    expect(stepServings(2, -1)).toBe(1);
    expect(stepServings(1, -1)).toBe(1);
    expect(stepServings(1, 1)).toBe(2);
  });

  it("bật tắt lựa chọn thành viên và chặn trùng nguyên liệu giữa thích và không ăn", () => {
    const m = makeMember();
    let draft = createInitialDraft(
      { profile: null, favoriteDishIds: [] },
      { members: [m] },
    );

    draft = toggleMemberPrepTag(draft, m.memberId, "SOFT");
    draft = toggleMemberCookMethod(draft, m.memberId, "BRAISE");
    draft = toggleMemberLikedIngredient(draft, m.memberId, "ing_pork");
    draft = toggleMemberDislikedIngredient(draft, m.memberId, "ing_pork");

    expect(draft.members[0]?.prepTags).toEqual(["SOFT"]);
    expect(draft.members[0]?.likedCookMethods).toEqual(["BRAISE"]);
    expect(draft.members[0]?.likedIngredientIds).toEqual(["ing_pork"]);
    expect(draft.members[0]?.dislikedIngredientIds).toEqual([]);

    draft = toggleMemberLikedIngredient(draft, m.memberId, "ing_pork");
    draft = toggleMemberDislikedIngredient(draft, m.memberId, "ing_pork");
    expect(draft.members[0]?.likedIngredientIds).toEqual([]);
    expect(draft.members[0]?.dislikedIngredientIds).toEqual(["ing_pork"]);
  });

  it("tìm đúng thành viên thay đổi và lọc món ruột hợp lệ trong danh mục", () => {
    const m1 = makeMember({
      memberId: "11111111-1111-4111-8111-111111111111",
      prepTags: ["SOFT"],
    });
    const m2 = makeMember({
      memberId: "22222222-2222-4222-8222-222222222222",
      displayName: "Bố",
    });
    const saved = [m1, m2];
    let draft = createInitialDraft(
      { profile: null, favoriteDishIds: [] },
      { members: saved },
    );

    draft = toggleMemberPrepTag(draft, m2.memberId, "LOW_OIL");
    expect(
      findChangedMembers(draft.members, saved).map((x) => x.memberId),
    ).toEqual([m2.memberId]);

    draft = toggleFavoriteDish(draft, "dish_seed_a");
    expect(hasFavoriteDishesChanged(draft.favoriteDishIds, [])).toBe(true);
    expect(
      filterValidFavoriteDishIds(
        ["dish_seed_a", "dish_seed_removed"],
        [makeDish("dish_seed_a")],
      ),
    ).toEqual(["dish_seed_a"]);
  });

  it("chỉ chấp nhận đường dẫn nội bộ hợp lệ cho resolveReturnPath", () => {
    expect(
      resolveReturnPath({ from: "/shopping-list?prefillText=ca+chua" }),
    ).toBe("/shopping-list?prefillText=ca+chua");
    expect(resolveReturnPath({ from: "//evil.example" })).toBe(
      "/planned-dishes",
    );
    expect(resolveReturnPath({ from: "/\\evil.example" })).toBe(
      "/planned-dishes",
    );
    expect(resolveReturnPath({ from: "https://evil.example" })).toBe(
      "/planned-dishes",
    );
    expect(resolveReturnPath(null)).toBe("/planned-dishes");
  });
});
