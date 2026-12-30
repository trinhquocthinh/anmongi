import type {
  CreatePantryLotBatchInput,
  CreatePantryLotBatchResponse,
} from "@trinhquocthinh/contracts";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import { isCommandIdRejected } from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";
import { toBatchItems, type PantryBasket } from "../domain/pantryBasket";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
  type PantryLotsApi,
} from "./pantryLotsPort";

interface PendingBasketCommand extends PendingCommand {
  items: CreatePantryLotBatchInput["items"];
}

function prepareCommand(
  current: PendingBasketCommand | undefined,
  basket: PantryBasket,
): PendingBasketCommand {
  const items = toBatchItems(basket);
  const signature = JSON.stringify(items);
  return current?.signature === signature
    ? current
    : { ...getOrCreateCommandId(current, signature), items };
}

async function refreshBasketQueries(queryClient: QueryClient) {
  const keys = [
    PANTRY_LOTS_QUERY_KEY,
    PANTRY_USE_SOON_QUERY_KEY,
    DEFROST_REMINDER_QUERY_KEY,
  ];
  await Promise.all(
    keys.map((queryKey) => queryClient.cancelQueries({ queryKey })),
  );
  await Promise.all(
    keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function useStorePantryBasket(api: PantryLotsApi) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useReconnectErrorState<string | null>(
    null,
  );
  const submittingRef = useRef(false);
  const pendingRef = useRef<PendingBasketCommand | undefined>(undefined);
  const mutation = useMutation({
    mutationFn: (body: CreatePantryLotBatchInput) =>
      api.createPantryLotBatch(body),
    gcTime: 0,
  });
  const submitBasket = async (
    basket: PantryBasket,
  ): Promise<CreatePantryLotBatchResponse | null> => {
    if (submittingRef.current) return null;
    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const pending = prepareCommand(pendingRef.current, basket);
      pendingRef.current = pending;
      const created = await mutation.mutateAsync({
        clientCommandId: pending.commandId,
        items: pending.items,
      });
      pendingRef.current = undefined;
      return created;
    } catch (error) {
      if (isCommandIdRejected(error)) pendingRef.current = undefined;
      setErrorMessage(getErrorMessage(error), error);
      return null;
    } finally {
      // Mất phản hồi vẫn có thể đã ghi, nên luôn tải lại dữ liệu.
      void refreshBasketQueries(queryClient);
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };
  const resetError = () => {
    setErrorMessage(null);
  };
  return { isSubmitting, errorMessage, submitBasket, resetError };
}
