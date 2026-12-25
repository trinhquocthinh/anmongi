import type {
  CreatePantryLotInput,
  IngredientDto,
  PantryLotDto,
} from "@trinhquocthinh/contracts";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import {
  isCommandIdRejected,
  readErrorCode,
} from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";
import {
  matchIngredientId,
  type QuickAddLotDraft,
} from "../domain/quickAddLotDraft";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
  type PantryLotsApi,
} from "./pantryLotsPort";

export interface AddPantryLotError {
  target: "categoryCode" | "storageZone" | "submit";
  message: string;
}

type LotPayloadWithoutCommandId = Omit<CreatePantryLotInput, "clientCommandId">;

interface PendingLotCommand extends PendingCommand {
  payload: LotPayloadWithoutCommandId;
}

function classifyAddLotError(error: unknown): AddPantryLotError {
  const code = readErrorCode(error);
  const message = getErrorMessage(error);
  if (code === "ERR_INVALID_SHELF_LIFE_CATEGORY") {
    return { target: "categoryCode", message };
  }
  if (code === "ERR_INVALID_STORAGE_ZONE") {
    return { target: "storageZone", message };
  }
  return { target: "submit", message };
}

function buildDraftSignature(draft: QuickAddLotDraft): string {
  return JSON.stringify({
    label: draft.label.trim(),
    categoryCode: draft.categoryCode ?? "",
    storageZone: draft.storageZone,
    lotSize: draft.lotSize,
    packageExpiryDate: draft.packageExpiryDate.trim() || null,
  });
}

function buildPayload(
  draft: QuickAddLotDraft,
  ingredients: readonly IngredientDto[],
): LotPayloadWithoutCommandId {
  const trimmedLabel = draft.label.trim();
  const trimmedExpiry = draft.packageExpiryDate.trim();
  return {
    ingredientId: matchIngredientId(trimmedLabel, ingredients),
    label: trimmedLabel,
    categoryCode: draft.categoryCode ?? "",
    storageZone: draft.storageZone,
    lotSize: draft.lotSize,
    packageExpiryDate: trimmedExpiry.length > 0 ? trimmedExpiry : null,
  };
}

async function refreshLotQueries(queryClient: QueryClient) {
  // Lô cất vào ngăn đông có thể sinh nhắc rã đông cho món kế tiếp
  const keys = [
    PANTRY_LOTS_QUERY_KEY,
    PANTRY_USE_SOON_QUERY_KEY,
    DEFROST_REMINDER_QUERY_KEY,
  ];
  // Lượt tải đầu đang bay có thể thiếu lô vừa cất, phải hủy rồi tải lại
  await Promise.all(
    keys.map((queryKey) => queryClient.cancelQueries({ queryKey })),
  );
  await Promise.all(
    keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function useAddPantryLot(api: PantryLotsApi) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<AddPantryLotError | null>(
    null,
  );
  const isSubmittingRef = useRef(false);
  const pendingCmdRef = useRef<PendingLotCommand | undefined>(undefined);

  const mutation = useMutation({
    mutationFn: (body: CreatePantryLotInput) => api.createPantryLot(body),
    gcTime: 0,
  });

  const submitLot = async (
    draft: QuickAddLotDraft,
    ingredients: readonly IngredientDto[],
  ): Promise<PantryLotDto | null> => {
    if (isSubmittingRef.current) return null;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    const signature = buildDraftSignature(draft);
    // Thử lại cùng nội dung người dùng nhập phải giữ nguyên payload và mã lệnh cũ
    const pending: PendingLotCommand =
      pendingCmdRef.current?.signature === signature
        ? pendingCmdRef.current
        : {
            ...getOrCreateCommandId(pendingCmdRef.current, signature),
            payload: buildPayload(draft, ingredients),
          };
    pendingCmdRef.current = pending;

    try {
      const created = await mutation.mutateAsync({
        clientCommandId: pending.commandId,
        ...pending.payload,
      });
      pendingCmdRef.current = undefined;
      return created;
    } catch (error) {
      if (isCommandIdRejected(error)) {
        pendingCmdRef.current = undefined;
      }
      setSubmitError(classifyAddLotError(error));
      return null;
    } finally {
      // Lỗi mất phản hồi vẫn có thể đã ghi, nên lỗi hay không cũng tải lại
      void refreshLotQueries(queryClient);
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const resetError = () => {
    setSubmitError(null);
  };

  return { isSubmitting, submitError, submitLot, resetError };
}
