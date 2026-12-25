import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { SuggestionRoleFilter } from "../domain/suggestionMeta";
import {
  buildSuggestionsQueryKey,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export function useSuggestions(api: PlannedDishesApi) {
  const [role, setRole] = useState<SuggestionRoleFilter>("ALL");
  const [includeDisliked, setIncludeDisliked] = useState(false);

  const query = useQuery({
    queryKey: buildSuggestionsQueryKey(role, includeDisliked),
    queryFn: ({ signal }) =>
      api.getSuggestions(
        role === "ALL" ? { includeDisliked } : { role, includeDisliked },
        signal,
      ),
    // Hồ sơ bếp, món ruột hoặc tủ bếp có thể vừa đổi ở màn khác
    refetchOnMount: "always",
    // Chỉ giữ danh sách cũ khi bật/tắt món không ăn; đổi vai món không giữ dữ liệu cũ
    placeholderData: (previousData, previousQuery) => {
      const prevParams = previousQuery?.queryKey[2];
      if (
        typeof prevParams === "object" &&
        prevParams !== null &&
        "role" in prevParams &&
        (prevParams as { role?: unknown }).role === role
      ) {
        return previousData;
      }
      return undefined;
    },
  });

  return {
    role,
    setRole,
    includeDisliked,
    setIncludeDisliked,
    items: query.data?.items ?? null,
    hiddenDislikedCount: query.data?.hiddenDislikedCount ?? 0,
    isLoading: query.isPending && query.data === undefined,
    error: query.error,
    retry: () => {
      void query.refetch();
    },
  };
}
