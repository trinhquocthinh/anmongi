import { isSavedLocally } from "../../../shared/utils/offline/SavedLocally";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useReconnectErrorState } from "../../../shared/hooks/useOnReconnect";
import { isCommandIdRejected } from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  getOrCreateCommandId,
  type PendingCommand,
} from "../../../shared/utils/ids/pendingCommand";

type QueryKey = readonly string[];
interface CommandJob<T> {
  signature: string;
  send: (clientCommandId: string) => Promise<T>;
}

async function refreshQueries(client: QueryClient, keys: readonly QueryKey[]) {
  await Promise.all(keys.map((queryKey) => client.cancelQueries({ queryKey })));
  for (const queryKey of keys) void client.invalidateQueries({ queryKey });
}

function useCommandMutation<T>() {
  return useMutation({
    mutationFn: ({
      send,
      commandId,
    }: {
      send: CommandJob<T>["send"];
      commandId: string;
    }) => send(commandId),
    networkMode: "always",
    retry: false,
    gcTime: 0,
  });
}

/** Preserve each uncertain command until its response arrives or its id is rejected. */
export function useShoppingCommand<T>(
  queryKeys: readonly QueryKey[],
  isReadOnly: boolean,
) {
  const client = useQueryClient();
  const pending = useRef(new Map<string, PendingCommand>());
  const busy = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useReconnectErrorState<string | null>(
    null,
  );
  const mutation = useCommandMutation<T>();
  const execute = async ({
    signature,
    send,
  }: CommandJob<T>): Promise<T | null> => {
    if (busy.current || isReadOnly) return null;
    busy.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setStatusText(null);
    const command = getOrCreateCommandId(
      pending.current.get(signature),
      signature,
    );
    pending.current.set(signature, command);
    try {
      const result = await mutation.mutateAsync({
        send,
        commandId: command.commandId,
      });
      if (isSavedLocally(result)) setStatusText("Đã lưu trên máy · Chờ gửi");
      pending.current.delete(signature);
      return result;
    } catch (error) {
      if (isCommandIdRejected(error)) pending.current.delete(signature);
      setErrorMessage(getErrorMessage(error), error);
      return null;
    } finally {
      // A lost response may still have committed the write.
      await refreshQueries(client, queryKeys);
      busy.current = false;
      setIsSubmitting(false);
    }
  };
  return {
    execute,
    isSubmitting,
    statusText,
    errorMessage,
    setErrorMessage,
    resetError: () => setErrorMessage(null),
  };
}
