import type {
  DishDto,
  MemberPreferenceDto,
  PutMemberPreferenceInput,
  UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  findChangedMembers,
  type OnboardingDraft,
} from "../domain/onboardingDraft";
import type { KitchenProfileApi } from "./kitchenProfilePort";
import {
  classifyProfileSaveError,
  MEMBERS_CHANGED_ERROR,
  type OnboardingSaveError,
} from "./saveErrors";
import type { PendingCommand } from "../../../shared/utils/ids/pendingCommand";
import {
  saveChangedMembersSequential,
  saveProfileAndRefresh,
} from "./saveSteps";

interface SaveInput {
  draft: OnboardingDraft;
  baseline: OnboardingDraft;
  dishes: readonly DishDto[];
}

function useOnboardingMutations(api: KitchenProfileApi) {
  const memberMutation = useMutation({
    mutationFn: ({
      memberId,
      body,
    }: {
      memberId: string;
      body: PutMemberPreferenceInput;
    }) => api.putMemberPreference(memberId, body),
    gcTime: 0,
  });
  const profileMutation = useMutation({
    mutationFn: (body: UpsertKitchenProfileInput) => api.putProfile(body),
    gcTime: 0,
  });
  return {
    mutateMember: memberMutation.mutateAsync,
    mutateProfile: profileMutation.mutateAsync,
  };
}

// Tab khác có thể đã đổi tài khoản; PUT profile không mang định danh nhà nên
// phải so thành viên trước khi ghi.
async function hasSameMembers(
  api: KitchenProfileApi,
  draft: OnboardingDraft,
): Promise<boolean> {
  const { members } = await api.getMemberPreferences();
  const currentIds = new Set(members.map((item) => item.memberId));
  return (
    currentIds.size === draft.members.length &&
    draft.members.every((item) => currentIds.has(item.memberId))
  );
}

export function useSaveKitchenOnboarding(
  api: KitchenProfileApi,
  onMemberSaved: (saved: MemberPreferenceDto) => void,
  onProfileSaved: (draft: OnboardingDraft, favoriteDishIds: string[]) => void,
  onMembersChanged: () => void,
) {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<OnboardingSaveError | null>(null);
  const isSavingRef = useRef(false);
  const pendingMemberCmdsRef = useRef(new Map<string, PendingCommand>());
  const pendingProfileCmdRef = useRef<PendingCommand | undefined>(undefined);
  const { mutateMember, mutateProfile } = useOnboardingMutations(api);

  const resetSaveState = () => {
    setSaveError(null);
    pendingMemberCmdsRef.current.clear();
    pendingProfileCmdRef.current = undefined;
  };

  const runSave = async (params: SaveInput): Promise<boolean> => {
    const { draft, baseline } = params;
    if (!(await hasSameMembers(api, draft))) {
      resetSaveState();
      onMembersChanged();
      setSaveError(MEMBERS_CHANGED_ERROR);
      return false;
    }
    const membersOk = await saveChangedMembersSequential({
      changedMembers: findChangedMembers(draft.members, baseline.members),
      pendingCmds: pendingMemberCmdsRef.current,
      mutateMember,
      onMemberSaved,
      onError: setSaveError,
    });
    if (!membersOk) return false;
    return saveProfileAndRefresh({
      ...params,
      pendingCmdRef: pendingProfileCmdRef,
      mutateProfile,
      onProfileSaved,
      onError: setSaveError,
      queryClient,
    });
  };

  const save = async (params: SaveInput): Promise<boolean> => {
    if (isSavingRef.current) return false;
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveError(null);
    try {
      return await runSave(params);
    } catch (error) {
      setSaveError(classifyProfileSaveError(error));
      return false;
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return { isSaving, saveError, save, resetSaveState };
}
