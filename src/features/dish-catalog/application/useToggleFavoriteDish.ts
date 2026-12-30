import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import {
  PROCUREMENT_ERRORS,
  type DishDto,
  type DishListResponse,
  type KitchenProfileResponse,
  type UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_PROFILE_QUERY_KEY } from "../../../shared/constants/kitchenProfileQueryKey";
import { readErrorCode } from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import { createUuidV7 } from "../../../shared/utils/ids/createUuidV7";
import { buildNextFavoriteIds } from "../domain/dishFilter";
import type { DishCatalogApi } from "./dishCatalogPort";

const HOUSEHOLD_CHANGED_MESSAGE =
  "Nhà đang xem vừa thay đổi. Bạn kiểm tra lại rồi chọn nhé.";

async function syncCaches(
  queryClient: QueryClient,
  freshDishes: DishListResponse,
  savedProfile: KitchenProfileResponse,
) {
  // Lượt tải cũ đang bay về sau sẽ ghi đè kết quả vừa lưu
  await Promise.all([
    queryClient.cancelQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY }),
    queryClient.cancelQueries({ queryKey: KITCHEN_PROFILE_QUERY_KEY }),
  ]);
  const favSet = new Set(savedProfile.favoriteDishIds);
  queryClient.setQueryData<DishListResponse>(KITCHEN_DISHES_QUERY_KEY, {
    ...freshDishes,
    dishes: freshDishes.dishes.map((item) => ({
      ...item,
      isFavorite: favSet.has(item.id),
    })),
  });
  queryClient.setQueryData<KitchenProfileResponse>(
    KITCHEN_PROFILE_QUERY_KEY,
    savedProfile,
  );
  // K02 dùng staleTime Infinity nên cần đánh dấu cũ để lần mở sau tải bản mới
  void queryClient.invalidateQueries({ queryKey: KITCHEN_PROFILE_QUERY_KEY });
}

function formatStatusText(dishName: string, wantFavorite: boolean): string {
  return wantFavorite
    ? `Đã thêm ${dishName} vào món ruột`
    : `Đã bỏ ${dishName} khỏi món ruột`;
}

async function performFavoriteToggle(params: {
  api: DishCatalogApi;
  queryClient: QueryClient;
  mutateProfile: (
    body: UpsertKitchenProfileInput,
  ) => Promise<KitchenProfileResponse>;
  dish: DishDto;
  loadedHouseholdId: string | null;
}): Promise<{ ok: true; statusText: string } | { ok: false; error: string }> {
  const { api, queryClient, dish, loadedHouseholdId } = params;
  const [freshProfile, freshDishes] = await Promise.all([
    api.getProfile(),
    api.getDishes(),
  ]);
  if (
    !freshProfile.profile ||
    freshProfile.profile.householdId !== loadedHouseholdId
  ) {
    void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: KITCHEN_PROFILE_QUERY_KEY });
    return { ok: false, error: HOUSEHOLD_CHANGED_MESSAGE };
  }

  const wantFavorite = !dish.isFavorite;
  const plan = buildNextFavoriteIds({
    latestFavoriteIds: freshProfile.favoriteDishIds,
    validDishIds: new Set(freshDishes.dishes.map((item) => item.id)),
    dishId: dish.id,
    wantFavorite,
  });
  if (!plan.dishExists) {
    void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
    return { ok: false, error: PROCUREMENT_ERRORS.ERR_DISH_NOT_FOUND.message };
  }
  if (plan.alreadyMatches) {
    await syncCaches(queryClient, freshDishes, freshProfile);
    return { ok: true, statusText: formatStatusText(dish.name, wantFavorite) };
  }

  // Mỗi lần bấm dùng mã mới: gửi lại mã cũ thì máy chủ chỉ phát lại phản hồi, không ghi
  const saved = await params.mutateProfile({
    clientCommandId: createUuidV7(),
    region: freshProfile.profile.region,
    defaultServings: freshProfile.profile.defaultServings,
    favoriteDishIds: plan.nextFavoriteIds,
  });
  await syncCaches(queryClient, freshDishes, saved);
  return { ok: true, statusText: formatStatusText(dish.name, wantFavorite) };
}

export function useToggleFavoriteDish(api: DishCatalogApi) {
  const queryClient = useQueryClient();
  const isSavingRef = useRef(false);
  const [pendingDishId, setPendingDishId] = useState<string | null>(null);
  const [actionError, setActionError] = useReconnectErrorState<string | null>(
    null,
  );
  const [status, setStatus] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (body: UpsertKitchenProfileInput) => api.putProfile(body),
    gcTime: 0,
  });

  const toggleFavorite = async (
    dish: DishDto,
    loadedHouseholdId: string | null,
  ) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setPendingDishId(dish.id);
    setActionError(null);
    setStatus(null);
    try {
      const outcome = await performFavoriteToggle({
        api,
        queryClient,
        mutateProfile: mutation.mutateAsync,
        dish,
        loadedHouseholdId,
      });
      if (outcome.ok) {
        setStatus(outcome.statusText);
      } else {
        setActionError(outcome.error);
      }
    } catch (error) {
      if (readErrorCode(error) === "ERR_DISH_NOT_FOUND") {
        void queryClient.invalidateQueries({
          queryKey: KITCHEN_DISHES_QUERY_KEY,
        });
      }
      setActionError(getErrorMessage(error), error);
    } finally {
      isSavingRef.current = false;
      setPendingDishId(null);
    }
  };

  return {
    isSaving: pendingDishId !== null,
    pendingDishId,
    actionError,
    status,
    toggleFavorite,
  };
}
