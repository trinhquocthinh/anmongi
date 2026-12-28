import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  isPantryRescueItem,
  type SuggestionRoleFilter,
} from "../domain/suggestionMeta";
import {
  buildSuggestionsQueryKey,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export function useSuggestions(api: PlannedDishesApi) {
  const [role, setRole] = useState<SuggestionRoleFilter>("ALL");
  const [includeDisliked, setIncludeDisliked] = useState(false);
  const queryRole = role === "RESCUE" ? "ALL" : role;

  const query = useQuery({
    queryKey: buildSuggestionsQueryKey(queryRole, includeDisliked),
    queryFn: ({ signal }) =>
      api.getSuggestions(
        queryRole === "ALL"
          ? { includeDisliked }
          : { role: queryRole, includeDisliked },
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
        (prevParams as { role?: unknown }).role === queryRole
      ) {
        return previousData;
      }
      return undefined;
    },
  });

  const items = useMemo(() => {
    const raw = query.data?.items ?? null;
    if (raw === null || role !== "RESCUE") return raw;
    return raw.filter(isPantryRescueItem);
  }, [query.data?.items, role]);

  return {
    role,
    setRole,
    includeDisliked,
    setIncludeDisliked,
    items,
    hiddenDislikedCount: query.data?.hiddenDislikedCount ?? 0,
    isLoading: query.isPending && query.data === undefined,
    error: query.error,
    retry: () => {
      void query.refetch();
    },
  };
}
