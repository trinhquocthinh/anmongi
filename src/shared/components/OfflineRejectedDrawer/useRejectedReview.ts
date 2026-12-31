import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { useOfflineQueue } from "../../offline/useOfflineQueue";
import type { QueueRecord } from "../../offline/indexedDbQueue";
import { getErrorMessage } from "../../utils/errors/getErrorMessage";
import { loadCurrentDishes, reviewAction } from "./reviewAction";

export function useRejectedReview() {
  const { records, identity, loading } = useOfflineQueue();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dishes, setDishes] = useState<{
    accountId: string;
    items: PlannedDishDto[];
  } | null>(null);
  const rejected = records.filter((record) => record.state === "REJECTED");
  const hasStale = rejected.some(
    (record) => record.error?.code === "ERR_STALE_PLANNED_DISH_VERSION",
  );
  const blocked = !useOnlineStatus() || identity?.status === "DELETION_PENDING";
  const accountId = identity?.accountId;
  useEffect(() => {
    if (!hasStale || blocked || !accountId) return;
    let live = true;
    void loadCurrentDishes()
      .then((queue) => {
        if (live) setDishes({ accountId, items: queue.items });
      })
      .catch((error) => {
        if (live) setMessage(getErrorMessage(error));
      });
    return () => {
      live = false;
    };
  }, [hasStale, blocked, accountId]);
  async function perform(record: QueueRecord, retry: boolean) {
    if (blocked || busyId || !accountId) return;
    setBusyId(record.command.clientCommandId);
    setMessage(null);
    try {
      setMessage(
        await reviewAction(
          record,
          retry,
          (items) => setDishes({ accountId, items }),
          () => {
            void queryClient.invalidateQueries();
          },
        ),
      );
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }
  return {
    rejected,
    loading,
    busyId,
    message,
    dishes: dishes && dishes.accountId === accountId ? dishes.items : null,
    blocked,
    perform,
  };
}
