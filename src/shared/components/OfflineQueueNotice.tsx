import { Link } from "react-router";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import ui from "../styles/kitchenUi.module.css";
import styles from "./OfflineQueueNotice.module.css";

export function OfflineQueueNotice() {
  const { rejectedCount } = useOfflineQueue();
  return rejectedCount ? (
    <p role="status" className={ui.actionAlert}>
      <Link to="/capture/review">Cần xác nhận lại ({rejectedCount})</Link>
    </p>
  ) : null;
}

export function OfflinePlannedBadge({
  plannedDishId,
}: {
  plannedDishId: string | undefined;
}) {
  const { records } = useOfflineQueue();
  const pending = records.some(
    ({ command }) =>
      (command.type === "PLANNED_DISH_SWAP" ||
        command.type === "PLANNED_DISH_CHECK_IN") &&
      command.payload.plannedDishId === plannedDishId,
  );
  return pending ? <OfflinePendingBadge /> : null;
}

export function OfflinePendingBadge() {
  return <span className={styles.pending}>Chờ gửi</span>;
}
