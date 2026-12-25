import {
  kitchenStatusDtoSchema,
  type KitchenStatusDto,
} from "@trinhquocthinh/contracts";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../shared/api/ApiError";
import { appHttpClient, subscribeHttpClientEvents } from "./apiClient";
import { FE_BUILT_LEVEL } from "../shared/constants/feBuiltLevel";
import { KITCHEN_STATUS_QUERY_KEY } from "../shared/constants/kitchenStatusQueryKey";
import { computeEffectiveGateLevel } from "../shared/utils/gate/computeEffectiveGateLevel";
import { refreshKitchenStatus } from "../shared/utils/gate/refreshKitchenStatus";

const VISIBILITY_STALE_MS = 60_000;
const GATE_DOWNGRADE_MESSAGE =
  "Tính năng này tạm đóng trong phiên bản hiện tại";

interface UseKitchenStatusOptions {
  feBuiltLevel?: number;
}

export interface UseKitchenStatusResult {
  status: KitchenStatusDto | undefined;
  isNotHouseholdMember: boolean;
  effectiveGateLevel: number;
  gateDowngradeMessage: string | null;
  error: unknown;
  isLoading: boolean;
  retryStatus: () => void;
}

function useVisibilityRefresh(
  queryClient: QueryClient,
  lastUpdatedAtRef: React.RefObject<number>,
): void {
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      if (Date.now() - lastUpdatedAtRef.current >= VISIBILITY_STALE_MS) {
        void refreshKitchenStatus(queryClient);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [lastUpdatedAtRef, queryClient]);
}

function useNotFoundRefresh(queryClient: QueryClient): void {
  const inFlightRef = useRef<boolean>(false);

  useEffect(() => {
    return subscribeHttpClientEvents({
      onKitchenNotFound: () => {
        if (inFlightRef.current) {
          return;
        }
        inFlightRef.current = true;
        void refreshKitchenStatus(queryClient).finally(() => {
          inFlightRef.current = false;
        });
      },
    });
  }, [queryClient]);
}

function useClearKitchenCacheOnLeave(
  queryClient: QueryClient,
  isNotHouseholdMember: boolean,
): void {
  useEffect(() => {
    if (!isNotHouseholdMember) {
      return;
    }
    queryClient.removeQueries({
      predicate: (item) =>
        item.queryKey[0] === "kitchen" && item.queryKey[1] !== "status",
    });
  }, [isNotHouseholdMember, queryClient]);
}

// Lỗi đến sau (503, mất mạng) hoặc lượt tải lại sẽ đè lỗi 403 trong query,
// nên phải nhớ việc mất quyền cho tới khi có lượt 200 mới.
function useIsNotHouseholdMember(
  error: unknown,
  dataUpdatedAt: number,
): boolean {
  const [deniedDataUpdatedAt, setDeniedDataUpdatedAt] = useState<number | null>(
    null,
  );
  const isDeniedNow =
    error instanceof ApiError && error.code === "ERR_NOT_HOUSEHOLD_MEMBER";

  if (isDeniedNow && deniedDataUpdatedAt !== dataUpdatedAt) {
    setDeniedDataUpdatedAt(dataUpdatedAt);
  }
  return isDeniedNow || deniedDataUpdatedAt === dataUpdatedAt;
}

export function useKitchenStatus(
  options: UseKitchenStatusOptions = {},
): UseKitchenStatusResult {
  const feBuiltLevel = options.feBuiltLevel ?? FE_BUILT_LEVEL;
  const queryClient = useQueryClient();
  const [gateDowngradeMessage, setGateDowngradeMessage] = useState<
    string | null
  >(null);
  const previousLevelRef = useRef<number | null>(null);
  const lastUpdatedAtRef = useRef<number>(0);

  const query = useQuery({
    queryKey: KITCHEN_STATUS_QUERY_KEY,
    queryFn: ({ signal }) =>
      appHttpClient({
        path: "/api/v1/kitchen/status",
        schema: kitchenStatusDtoSchema,
        signal,
      }),
  });

  const isNotHouseholdMember = useIsNotHouseholdMember(
    query.error,
    query.dataUpdatedAt,
  );

  const effectiveGateLevel = computeEffectiveGateLevel(
    feBuiltLevel,
    query.data?.gateV1Level,
  );

  useEffect(() => {
    if (!query.data) {
      return;
    }
    lastUpdatedAtRef.current = query.dataUpdatedAt;
    const previousLevel = previousLevelRef.current;
    if (previousLevel !== null && effectiveGateLevel !== previousLevel) {
      setGateDowngradeMessage(
        effectiveGateLevel < previousLevel ? GATE_DOWNGRADE_MESSAGE : null,
      );
    }
    previousLevelRef.current = effectiveGateLevel;
  }, [effectiveGateLevel, query.data, query.dataUpdatedAt]);

  useClearKitchenCacheOnLeave(queryClient, isNotHouseholdMember);
  useVisibilityRefresh(queryClient, lastUpdatedAtRef);
  useNotFoundRefresh(queryClient);

  const retryStatus = useCallback(() => {
    void refreshKitchenStatus(queryClient);
  }, [queryClient]);

  return {
    status: isNotHouseholdMember ? undefined : query.data,
    isNotHouseholdMember,
    effectiveGateLevel,
    gateDowngradeMessage,
    error: query.error,
    isLoading: query.isLoading,
    retryStatus,
  };
}
