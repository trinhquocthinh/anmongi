import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";
import type { RouteNotice } from "../../../shared/utils/routeNotice";
import {
  buildCheckInCommandSignature,
  CHECK_IN_SUCCESS_TEXT,
  collectUsedUpLotIds,
  isPlannedDishTerminalError,
  leaveOnTerminalError,
  resolveSubmitError,
  syncCacheAfterCheckIn,
  type CheckInConflictState,
  type SubmitErrorOutcome,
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

async function executeCheckInSubmit(params: {
  api: CheckInApi;
  preview: CheckInPreviewResponse;
  usedUpByLotId: Readonly<Record<string, boolean>>;
  pendingRef: { current: PendingCommand | undefined };
  queryClient: QueryClient;
  isDishActive: (dishId: string) => boolean;
  onNavigateToToday: (notice: RouteNotice) => void;
}): Promise<SubmitErrorOutcome | null> {
  const { api, preview, usedUpByLotId, pendingRef, queryClient } = params;
  const usedUpLotIds = collectUsedUpLotIds(
    preview.matchedOpenLots,
    usedUpByLotId,
  );
  const sig = buildCheckInCommandSignature(
    preview.plannedDish.id,
    preview.plannedDish.version,
    usedUpLotIds,
  );
  const pending = getOrCreateCommandId(pendingRef.current, sig);
  pendingRef.current = pending;
  try {
    const res = await api.submitCheckIn(preview.plannedDish.id, {
      clientCommandId: pending.commandId,
      expectedVersion: preview.plannedDish.version,
      usedUpLotIds,
    });
    pendingRef.current = undefined;
    syncCacheAfterCheckIn(
      queryClient,
      preview.plannedDish.id,
      res.openDefrostReminder,
    );
    if (params.isDishActive(preview.plannedDish.id)) {
      params.onNavigateToToday({
        tone: "success",
        text: CHECK_IN_SUCCESS_TEXT,
      });
    }
    return null;
  } catch (error) {
    const out = resolveSubmitError(
      error,
      preview.plannedDish,
      queryClient,
      params.onNavigateToToday,
      params.isDishActive(preview.plannedDish.id),
    );
    if (out.clearPending) pendingRef.current = undefined;
    return out;
  }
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

export function usePlannedDishCheckIn(
  api: CheckInApi,
  plannedDishId: string,
  options: {
    isReadOnly: boolean;
    onNavigateToToday: (notice: RouteNotice) => void;
  },
) {
  const { isReadOnly, onNavigateToToday } = options;
  const isDishActive = useActiveDishGuard(plannedDishId);
  const [usedUpByLotId, setUsedUpByLotId] = useState<
    Readonly<Record<string, boolean>>
  >({});

  const previewQuery = useQuery({
    queryKey: buildCheckInPreviewQueryKey(plannedDishId),
    queryFn: ({ signal }) => api.getPreview(plannedDishId, signal),
    enabled: !isReadOnly && plannedDishId.length > 0,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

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

  const submission = useCheckInSubmission({
    api,
    isReadOnly,
    preview: previewQuery.data,
    usedUpByLotId,
    isDishActive,
    refetchPreview: () => previewQuery.refetch(),
    onNavigateToToday,
  });

  return {
    preview: isReadOnly ? undefined : previewQuery.data,
    isPreviewLoading: !isReadOnly && previewQuery.isPending,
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
