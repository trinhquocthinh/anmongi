import { useEffect, useState, useSyncExternalStore } from "react";
import { onlineManager, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PlannedDishesApi } from "../../../../planned-dishes/application/plannedDishesPort";
import { PLANNED_DISHES_QUERY_KEY } from "../../../../planned-dishes/application/plannedDishesPort";
import { useMarketSwap } from "../../../../planned-dishes/application/useMarketSwap";
import { swapCandidatesQueryOptions } from "../../../../planned-dishes/application/swapCandidatesQueryOptions";

// Chỉ áp dụng cho lượt tải sẵn; mở bảng vẫn tải lại ngay khi có mạng.
const PREFETCH_STALE_TIME = 5 * 60 * 1000;
const subscribeOnline = (notify: () => void) => onlineManager.subscribe(notify);

export function useShoppingSwap(api: PlannedDishesApi) {
  const [notice, setNotice] = useState<string | null>(null);
  const client = useQueryClient();
  const queue = useQuery({
    queryKey: PLANNED_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getQueue(signal),
  });
  const isOnline = useSyncExternalStore(subscribeOnline, () =>
    onlineManager.isOnline(),
  );
  const items = queue.data?.items;
  useEffect(() => {
    if (!isOnline || !items) return;
    for (const item of items) {
      void client.prefetchQuery({
        ...swapCandidatesQueryOptions(api, item.id),
        staleTime: PREFETCH_STALE_TIME,
      });
    }
  }, [api, client, items, isOnline]);
  const swap = useMarketSwap(api, {
    onSwapSuccess: setNotice,
    onSwapConflict: () => {
      setNotice(
        "Món này vừa được cập nhật trên thiết bị khác — vui lòng chọn lại món từ danh sách mới nhất.",
      );
      void client.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    },
    onTargetGone: setNotice,
  });
  return { swap, queue, notice };
}
