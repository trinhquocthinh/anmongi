import { KITCHEN_STATUS_QUERY_KEY } from "../../constants/kitchenStatusQueryKey";

interface QueryInvalidator {
  invalidateQueries: (filters: {
    queryKey: readonly unknown[];
  }) => Promise<void>;
}

export function refreshKitchenStatus(
  queryClient: QueryInvalidator,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: KITCHEN_STATUS_QUERY_KEY,
  });
}
