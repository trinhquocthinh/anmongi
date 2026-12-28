import type {
  CookMethod,
  MemberPreferenceDto,
  PrepTag,
  Region,
} from "@trinhquocthinh/contracts";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import {
  createInitialDraft,
  stepServings,
  toggleFavoriteDish,
  toggleMemberCookMethod,
  toggleMemberDislikedIngredient,
  toggleMemberLikedIngredient,
  toggleMemberPrepTag,
  type OnboardingDraft,
} from "../domain/onboardingDraft";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_PROFILE_QUERY_KEY } from "../../../shared/constants/kitchenProfileQueryKey";
import {
  KITCHEN_MEMBER_PREFS_QUERY_KEY,
  type KitchenProfileApi,
} from "./kitchenProfilePort";
import { useSaveKitchenOnboarding } from "./useSaveKitchenOnboarding";

function useDraftState(initialDraft: OnboardingDraft | null) {
  const [editedDraft, setEditedDraft] = useState<OnboardingDraft | null>(null);
  const [savedBaseline, setSavedBaseline] = useState<OnboardingDraft | null>(
    null,
  );

  const updateDraft = useCallback(
    (updater: (current: OnboardingDraft) => OnboardingDraft) => {
      setEditedDraft((prev) => {
        const current = prev ?? initialDraft;
        return current ? updater(current) : null;
      });
    },
    [initialDraft],
  );

  const onMemberSaved = useCallback(
    (saved: MemberPreferenceDto) => {
      setSavedBaseline((prev) => {
        const current = prev ?? initialDraft;
        if (!current) return null;
        return {
          ...current,
          members: current.members.map((item) =>
            item.memberId === saved.memberId ? saved : item,
          ),
        };
      });
    },
    [initialDraft],
  );

  const onProfileSaved = useCallback(
    (savedDraft: OnboardingDraft, favoriteDishIds: string[]) => {
      setSavedBaseline((prev) => {
        const current = prev ?? initialDraft;
        if (!current) return null;
        return {
          ...current,
          region: savedDraft.region,
          defaultServings: savedDraft.defaultServings,
          favoriteDishIds: [...favoriteDishIds],
        };
      });
    },
    [initialDraft],
  );

  const resetDraft = useCallback(() => {
    setEditedDraft(null);
    setSavedBaseline(null);
  }, []);

  return {
    draft: editedDraft ?? initialDraft,
    baseline: savedBaseline ?? initialDraft,
    updateDraft,
    onMemberSaved,
    onProfileSaved,
    resetDraft,
  };
}

function createDraftActions(
  updateDraft: (updater: (current: OnboardingDraft) => OnboardingDraft) => void,
) {
  return {
    setRegion: (region: Region) => updateDraft((prev) => ({ ...prev, region })),
    changeServings: (delta: -1 | 1) =>
      updateDraft((prev) => ({
        ...prev,
        defaultServings: stepServings(prev.defaultServings, delta),
      })),
    togglePrepTag: (memberId: string, tag: PrepTag) =>
      updateDraft((prev) => toggleMemberPrepTag(prev, memberId, tag)),
    toggleCookMethod: (memberId: string, method: CookMethod) =>
      updateDraft((prev) => toggleMemberCookMethod(prev, memberId, method)),
    toggleLikedIngredient: (memberId: string, ingredientId: string) =>
      updateDraft((prev) =>
        toggleMemberLikedIngredient(prev, memberId, ingredientId),
      ),
    toggleDislikedIngredient: (memberId: string, ingredientId: string) =>
      updateDraft((prev) =>
        toggleMemberDislikedIngredient(prev, memberId, ingredientId),
      ),
    toggleFavoriteDish: (dishId: string) =>
      updateDraft((prev) => toggleFavoriteDish(prev, dishId)),
  };
}

function useOnboardingQueries(api: KitchenProfileApi) {
  const profileQuery = useQuery({
    queryKey: KITCHEN_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => api.getProfile(signal),
    staleTime: Infinity,
    gcTime: 0,
    // Sổ món giữ hồ sơ trong bộ nhớ đệm lâu hơn, mở form bằng bản cũ sẽ ghi đè bản mới
    refetchOnMount: "always",
  });
  const membersQuery = useQuery({
    queryKey: KITCHEN_MEMBER_PREFS_QUERY_KEY,
    queryFn: ({ signal }) => api.getMemberPreferences(signal),
    staleTime: Infinity,
    gcTime: 0,
  });
  const dishesQuery = useQuery({
    queryKey: KITCHEN_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getDishes(signal),
  });
  return { profileQuery, membersQuery, dishesQuery };
}

function createDefaultOnboardingDraft(
  baseline: OnboardingDraft,
): OnboardingDraft {
  return {
    region: "MIXED",
    defaultServings: 2,
    favoriteDishIds: [],
    members: baseline.members,
  };
}

function computeQueryStatus(
  queries: ReturnType<typeof useOnboardingQueries>,
  hasDraft: boolean,
) {
  const { profileQuery, membersQuery, dishesQuery } = queries;
  const dishesLoadError = dishesQuery.data ? null : dishesQuery.error;
  const loadError =
    profileQuery.error ?? membersQuery.error ?? dishesLoadError ?? null;
  const isLoading =
    !loadError &&
    (profileQuery.isPending ||
      profileQuery.isFetching ||
      membersQuery.isPending ||
      membersQuery.isFetching ||
      dishesQuery.isPending ||
      !hasDraft);
  return { loadError, isLoading };
}

function retryFailedQueries(queries: ReturnType<typeof useOnboardingQueries>) {
  if (queries.profileQuery.isError) void queries.profileQuery.refetch();
  if (queries.membersQuery.isError) void queries.membersQuery.refetch();
  if (queries.dishesQuery.isError) void queries.dishesQuery.refetch();
}

export function useKitchenOnboarding(api: KitchenProfileApi) {
  const queries = useOnboardingQueries(api);
  const { profileQuery, membersQuery, dishesQuery } = queries;
  const initialDraft = useMemo(
    () =>
      profileQuery.data && membersQuery.data
        ? createInitialDraft(profileQuery.data, membersQuery.data)
        : null,
    [membersQuery.data, profileQuery.data],
  );
  const state = useDraftState(initialDraft);
  const reloadDraft = () => {
    state.resetDraft();
    void profileQuery.refetch();
    void membersQuery.refetch();
    void dishesQuery.refetch();
  };
  const { isSaving, saveError, save, resetSaveState } =
    useSaveKitchenOnboarding(
      api,
      state.onMemberSaved,
      state.onProfileSaved,
      reloadDraft,
    );
  const { loadError, isLoading } = computeQueryStatus(
    queries,
    state.draft !== null,
  );
  const dishes = dishesQuery.data?.dishes ?? [];

  return {
    draft: state.draft,
    dishes,
    ingredients: dishesQuery.data?.ingredients ?? [],
    isLoading,
    loadError,
    isSaving,
    saveError,
    retryLoad: () => retryFailedQueries(queries),
    reloadAll: () => {
      resetSaveState();
      reloadDraft();
    },
    save: async () =>
      state.draft && state.baseline
        ? save({ draft: state.draft, baseline: state.baseline, dishes })
        : false,
    skipWithDefaults: async () =>
      state.baseline
        ? save({
            draft: createDefaultOnboardingDraft(state.baseline),
            baseline: state.baseline,
            dishes,
          })
        : false,
    ...createDraftActions(state.updateDraft),
  };
}
