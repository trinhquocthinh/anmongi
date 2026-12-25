import type {
  DishDto,
  KitchenProfileResponse,
  KitchenStatusDto,
  MemberPreferenceDto,
  PutMemberPreferenceInput,
  UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import type { RefObject } from "react";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import { refreshKitchenStatus } from "../../../shared/utils/gate/refreshKitchenStatus";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import {
  filterValidFavoriteDishIds,
  hasFavoriteDishesChanged,
  type OnboardingDraft,
} from "../domain/onboardingDraft";
import { KITCHEN_DISHES_QUERY_KEY } from "./kitchenProfilePort";
import {
  classifyMemberSaveError,
  classifyProfileSaveError,
  isCommandIdRejected,
  type OnboardingSaveError,
} from "./saveErrors";

export interface PendingCommand {
  signature: string;
  commandId: string;
}

function getOrCreateCommandId(
  current: PendingCommand | undefined,
  signature: string,
): PendingCommand {
  if (current && current.signature === signature) {
    return current;
  }
  return { signature, commandId: createUuidV7() };
}

export async function saveChangedMembersSequential(params: {
  changedMembers: readonly MemberPreferenceDto[];
  pendingCmds: Map<string, PendingCommand>;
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
    const cmd = getOrCreateCommandId(
      params.pendingCmds.get(member.memberId),
      JSON.stringify(payload),
    );
    params.pendingCmds.set(member.memberId, cmd);
    try {
      const saved = await params.mutateMember({
        memberId: member.memberId,
        body: { clientCommandId: cmd.commandId, ...payload },
      });
      params.pendingCmds.delete(member.memberId);
      params.onMemberSaved(saved);
    } catch (error) {
      if (isCommandIdRejected(error)) {
        params.pendingCmds.delete(member.memberId);
      }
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
  pendingCmdRef: RefObject<PendingCommand | undefined>;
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
  const payload = {
    region: params.draft.region,
    defaultServings: params.draft.defaultServings,
    ...(validFavoriteIds !== undefined
      ? { favoriteDishIds: validFavoriteIds }
      : {}),
  };
  const cmd = getOrCreateCommandId(
    params.pendingCmdRef.current,
    JSON.stringify(payload),
  );
  params.pendingCmdRef.current = cmd;

  const body: UpsertKitchenProfileInput = {
    clientCommandId: cmd.commandId,
    ...payload,
  };

  try {
    const saved = await params.mutateProfile(body);
    params.pendingCmdRef.current = undefined;
    params.onProfileSaved(params.draft, saved.favoriteDishIds);
  } catch (error) {
    if (isCommandIdRejected(error)) {
      params.pendingCmdRef.current = undefined;
    }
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
