import {
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from "@tanstack/react-query";
import { ApiError } from "../shared/api/ApiError";
import { NetworkError } from "../shared/api/NetworkError";
import { KITCHEN_STATUS_QUERY_KEY } from "../shared/constants/kitchenStatusQueryKey";
import { refreshKitchenStatus } from "../shared/utils/gate/refreshKitchenStatus";

const MAX_RETRIES = 2;
const STALE_TIME_MS = 30_000;

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) {
    return false;
  }
  if (error instanceof NetworkError) {
    return true;
  }
  if (error instanceof ApiError) {
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
    return error.status >= 500;
  }
  return false;
}

function isNotHouseholdMemberError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ERR_NOT_HOUSEHOLD_MEMBER";
}

function isKitchenStatusKey(queryKey: readonly unknown[]): boolean {
  return (
    queryKey.length === KITCHEN_STATUS_QUERY_KEY.length &&
    queryKey[0] === KITCHEN_STATUS_QUERY_KEY[0] &&
    queryKey[1] === KITCHEN_STATUS_QUERY_KEY[1]
  );
}

export function createQueryClient(): QueryClient {
  if (typeof navigator !== "undefined")
    onlineManager.setOnline(navigator.onLine);
  let refreshingNotMember = false;

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (
          isNotHouseholdMemberError(error) &&
          !isKitchenStatusKey(query.queryKey)
        ) {
          handleNotHouseholdMember();
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        if (isNotHouseholdMemberError(error)) {
          handleNotHouseholdMember();
        }
      },
    }),
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        refetchOnWindowFocus: false,
        staleTime: STALE_TIME_MS,
      },
      mutations: {
        // Mất mạng thì báo lỗi ngay, không treo rồi tự gửi khi có mạng lại.
        networkMode: "always",
        retry: false,
      },
    },
  });

  function handleNotHouseholdMember(): void {
    if (refreshingNotMember) {
      return;
    }
    const statusState = client.getQueryState(KITCHEN_STATUS_QUERY_KEY);
    if (isNotHouseholdMemberError(statusState?.error)) {
      return;
    }
    refreshingNotMember = true;
    void refreshKitchenStatus(client).finally(() => {
      refreshingNotMember = false;
    });
  }

  return client;
}
