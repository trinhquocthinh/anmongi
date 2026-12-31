import { useEffect, useState } from "react";
import type { QueueRecord } from "./indexedDbQueue";
import type { OfflineIdentity } from "./identity";
import { OFFLINE_QUEUE_EVENT } from "./queueEvents";

interface Snapshot {
  records: QueueRecord[];
  identity: OfflineIdentity | null;
  loading: boolean;
}
export function useOfflineQueue() {
  const [snapshot, setSnapshot] = useState<Snapshot>({
    records: [],
    identity: null,
    loading: true,
  });
  useEffect(() => {
    let mounted = true;
    let generation = 0;
    async function reload() {
      const current = ++generation;
      const [{ getPageIdentity }, { listRecords }] = await Promise.all([
        import("./identity"),
        import("./indexedDbQueue"),
      ]);
      const identity = getPageIdentity();
      const records = identity ? await listRecords(identity.accountId) : [];
      if (mounted && current === generation)
        setSnapshot({ identity, records, loading: false });
    }
    const update = () => {
      void reload().catch(() => {
        if (mounted)
          setSnapshot({ records: [], identity: null, loading: false });
      });
    };
    update();
    window.addEventListener(OFFLINE_QUEUE_EVENT, update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      mounted = false;
      window.removeEventListener(OFFLINE_QUEUE_EVENT, update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return {
    ...snapshot,
    pendingCount: snapshot.records.filter(
      (record) => record.state === "PENDING",
    ).length,
    rejectedCount: snapshot.records.filter(
      (record) => record.state === "REJECTED",
    ).length,
  };
}
