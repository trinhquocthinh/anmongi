import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PlannedDishesApi } from "../../../../planned-dishes/application/plannedDishesPort";
import { PLANNED_DISHES_QUERY_KEY } from "../../../../planned-dishes/application/plannedDishesPort";
import { useMarketSwap } from "../../../../planned-dishes/application/useMarketSwap";
export function useShoppingSwap(api: PlannedDishesApi) {
  const [notice, setNotice] = useState<string | null>(null);
  const client = useQueryClient();
  const queue = useQuery({
    queryKey: PLANNED_DISHES_QUERY_KEY,
    queryFn: ({ signal }) => api.getQueue(signal),
  });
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
