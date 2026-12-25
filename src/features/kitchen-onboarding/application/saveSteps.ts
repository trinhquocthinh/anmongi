import type {
  DishDto,
  KitchenProfileResponse,
  KitchenStatusDto,
  MemberPreferenceDto,
  PutMemberPreferenceInput,
  UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import { refreshKitchenStatus } from "../../../shared/utils/gate/refreshKitchenStatus";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import {
  filterValidFavoriteDishIds,
  hasFavoriteDishesChanged,
  type OnboardingDraft,
} from "../domain/onboardingDraft";
import {
  classifyMemberSaveError,
  classifyProfileSaveError,
  type OnboardingSaveError,
} from "./saveErrors";

// Mỗi lượt lưu dùng mã mới: hai lệnh PUT ghi thay toàn bộ nên gửi lại vô hại,
// còn gửi lại mã cũ thì máy chủ chỉ phát lại phản hồi, không ghi.
export async function saveChangedMembersSequential(params: {
  changedMembers: readonly MemberPreferenceDto[];
  mutateMember: (args: {
    memberId: string;
    body: PutMemberPreferenceInput;
  }) => Promise<MemberPreferenceDto>;
  onMemberSaved: (saved: MemberPreferenceDto) => void;
  onError: (err: OnboardingSaveError) => void;
}): Promise<boolean> {
  for (const member of params.changedMembers) {
    const payload = {
      prepTags: member.prepTags,
      likedIngredientIds: member.likedIngredientIds,
      likedCookMethods: member.likedCookMethods,
      dislikedIngredientIds: member.dislikedIngredientIds,
    };
    try {
      const saved = await params.mutateMember({
        memberId: member.memberId,
        body: { clientCommandId: createUuidV7(), ...payload },
      });
      params.onMemberSaved(saved);
    } catch (error) {
      params.onError(classifyMemberSaveError(member.memberId, error));
      return false;
    }
  }
  return true;
}

async function syncCachesAfterProfileSave(
  queryClient: QueryClient,
): Promise<void> {
  // setQueryData xóa lỗi đang có, nên không ghi đè khi status vừa báo mất quyền
  if (queryClient.getQueryState(KITCHEN_STATUS_QUERY_KEY)?.status !== "error") {
    queryClient.setQueryData<KitchenStatusDto>(
      KITCHEN_STATUS_QUERY_KEY,
      (prev) => (prev ? { ...prev, hasKitchenProfile: true } : prev),
    );
  }
  try {
    await refreshKitchenStatus(queryClient);
  } catch {
    // Refresh lỗi không coi là lưu lỗi
  }
  void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
}

export async function saveProfileAndRefresh(params: {
  draft: OnboardingDraft;
  baseline: OnboardingDraft;
  dishes: readonly DishDto[];
  mutateProfile: (
    body: UpsertKitchenProfileInput,
  ) => Promise<KitchenProfileResponse>;
  onProfileSaved: (draft: OnboardingDraft, favoriteDishIds: string[]) => void;
  onError: (err: OnboardingSaveError) => void;
  queryClient: QueryClient;
}): Promise<boolean> {
  const favoritesChanged = hasFavoriteDishesChanged(
    params.draft.favoriteDishIds,
    params.baseline.favoriteDishIds,
  );
  const validFavoriteIds = favoritesChanged
    ? filterValidFavoriteDishIds(params.draft.favoriteDishIds, params.dishes)
    : undefined;
  const body: UpsertKitchenProfileInput = {
    clientCommandId: createUuidV7(),
    region: params.draft.region,
    defaultServings: params.draft.defaultServings,
    ...(validFavoriteIds !== undefined
      ? { favoriteDishIds: validFavoriteIds }
      : {}),
  };

  try {
    const saved = await params.mutateProfile(body);
    params.onProfileSaved(params.draft, saved.favoriteDishIds);
  } catch (error) {
    const classified = classifyProfileSaveError(error);
    if (classified.target === "favorites") {
      void params.queryClient.invalidateQueries({
        queryKey: KITCHEN_DISHES_QUERY_KEY,
      });
    }
    params.onError(classified);
    return false;
  }

  await syncCachesAfterProfileSave(params.queryClient);
  return true;
}
