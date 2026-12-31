import { executeCheckInSubmit } from "./executeCheckInSubmit";
import { useOnlineStatus } from "../../../shared/hooks/useOnlineStatus";
import { PLANNED_DISHES_QUERY_KEY } from "../../planned-dishes/application/plannedDishesPort";
import type { PlannedDishQueueDto } from "@trinhquocthinh/contracts";
import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { type PendingCommand } from "../../../shared/utils/ids/pendingCommand";
import type { RouteNotice } from "../../../shared/utils/routeNotice";
import {
  isPlannedDishTerminalError,
  leaveOnTerminalError,
  type CheckInConflictState,
} from "./checkInHelpers";
import { buildCheckInPreviewQueryKey, type CheckInApi } from "./checkInPort";

export type { CheckInConflictState };
export type CheckInLotAction = "REMAINING" | "USED_UP";

interface SubmissionParams {
  api: CheckInApi;
  isReadOnly: boolean;
  preview: CheckInPreviewResponse | undefined;
  usedUpByLotId: Readonly<Record<string, boolean>>;
  isDishActive: (dishId: string) => boolean;
  refetchPreview: () => Promise<{ isError: boolean }>;
  onNavigateToToday: (notice: RouteNotice) => void;
}

function useConflictReload(
  refetchPreview: () => Promise<{ isError: boolean }>,
  onResolved: () => void,
) {
  const [isReloadingConflict, setIsReloadingConflict] = useState(false);

  const reloadFromConflict = async () => {
    setIsReloadingConflict(true);
    try {
      const result = await refetchPreview();
      if (!result.isError) onResolved();
    } finally {
      setIsReloadingConflict(false);
    }
  };

  return { isReloadingConflict, reloadFromConflict };
}

function useCheckInSubmission(params: SubmissionParams) {
  const { api, isReadOnly, preview, usedUpByLotId, refetchPreview } = params;
  const queryClient = useQueryClient();
  const isSubmittingRef = useRef(false);
  const pendingRef = useRef<PendingCommand | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [lotClosedMessage, setLotClosedMessage] = useState<string | null>(null);
  const [conflict, setConflict] = useState<CheckInConflictState | null>(null);

  const { isReloadingConflict, reloadFromConflict } = useConflictReload(
    refetchPreview,
    () => {
      setConflict(null);
      setSubmitError(null);
    },
  );

  const submit = async () => {
    if (isSubmittingRef.current || isReadOnly || !preview || conflict !== null)
      return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setLotClosedMessage(null);
    try {
      const out = await executeCheckInSubmit({
        api,
        preview,
        usedUpByLotId,
        pendingRef,
        queryClient,
        isDishActive: params.isDishActive,
        onNavigateToToday: params.onNavigateToToday,
      });
      if (out) {
        setLotClosedMessage(out.lotClosedMessage);
        setConflict(out.conflict);
        setSubmitError(out.submitError);
        if (out.shouldRefetchPreview) {
          await refetchPreview();
        }
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    isSubmitting,
    submitError,
    lotClosedMessage,
    conflict,
    isReloadingConflict,
    submit,
    reloadFromConflict,
  };
}

function useActiveDishGuard(plannedDishId: string) {
  const activeDishIdRef = useRef<string | null>(null);

  // Cập nhật theo effect để an toàn với StrictMode (mount -> cleanup -> mount)
  useEffect(() => {
    activeDishIdRef.current = plannedDishId;
    return () => {
      activeDishIdRef.current = null;
    };
  }, [plannedDishId]);

  return useCallback(
    (dishId: string) => activeDishIdRef.current === dishId,
    [],
  );
}

function useTerminalPreviewRedirect(
  error: unknown,
  plannedDishId: string,
  isDishActive: (dishId: string) => boolean,
  onNavigateToToday: (notice: RouteNotice) => void,
) {
  const queryClient = useQueryClient();
  const handledErrorRef = useRef<unknown>(null);

  useEffect(() => {
    if (!error || !isPlannedDishTerminalError(error)) return;
    if (handledErrorRef.current === error) return;
    handledErrorRef.current = error;
    leaveOnTerminalError(
      queryClient,
      error,
      onNavigateToToday,
      isDishActive(plannedDishId),
    );
  }, [error, isDishActive, onNavigateToToday, plannedDishId, queryClient]);
}

function usePreviewQuery(
  api: CheckInApi,
  plannedDishId: string,
  isReadOnly: boolean,
) {
  return useQuery({
    queryKey: buildCheckInPreviewQueryKey(plannedDishId),
    queryFn: ({ signal }) => api.getPreview(plannedDishId, signal),
    enabled: !isReadOnly && plannedDishId.length > 0,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function usePlannedDishCheckIn(
  api: CheckInApi,
  plannedDishId: string,
  options: {
    isReadOnly: boolean;
    onNavigateToToday: (notice: RouteNotice) => void;
  },
) {
  const { isReadOnly, onNavigateToToday } = options;
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const isDishActive = useActiveDishGuard(plannedDishId);
  const [usedUpByLotId, setUsedUpByLotId] = useState<
    Readonly<Record<string, boolean>>
  >({});

  const previewQuery = usePreviewQuery(api, plannedDishId, isReadOnly);

  useTerminalPreviewRedirect(
    previewQuery.error,
    plannedDishId,
    isDishActive,
    onNavigateToToday,
  );

  const setLotAction = useCallback(
    (lotId: string, action: CheckInLotAction) => {
      setUsedUpByLotId((prev) => ({ ...prev, [lotId]: action === "USED_UP" }));
    },
    [],
  );

  const cachedDish = queryClient
    .getQueryData<PlannedDishQueueDto>(PLANNED_DISHES_QUERY_KEY)
    ?.items.find((dish) => dish.id === plannedDishId);
  const preview =
    previewQuery.data ??
    (!isOnline && cachedDish
      ? { plannedDish: cachedDish, matchedOpenLots: [] }
      : undefined);
  const submission = useCheckInSubmission({
    api,
    isReadOnly,
    preview,
    usedUpByLotId,
    isDishActive,
    refetchPreview: () => previewQuery.refetch(),
    onNavigateToToday,
  });

  return {
    preview: isReadOnly ? undefined : preview,
    isPreviewLoading: !isReadOnly && !preview && previewQuery.isPending,
    previewError:
      isReadOnly || isPlannedDishTerminalError(previewQuery.error)
        ? null
        : previewQuery.error,
    usedUpByLotId,
    setLotAction,
    retryPreview: () => void previewQuery.refetch(),
    ...submission,
  };
}
