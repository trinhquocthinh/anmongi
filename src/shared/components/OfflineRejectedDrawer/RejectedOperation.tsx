import {
  PROCUREMENT_ERRORS,
  type PlannedDishDto,
} from "@trinhquocthinh/contracts";
import type { QueueRecord } from "../../offline/indexedDbQueue";
import styles from "./OfflineRejectedDrawer.module.css";

function reason(record: QueueRecord) {
  const code = record.error?.code;
  if (code && Object.prototype.hasOwnProperty.call(PROCUREMENT_ERRORS, code)) {
    return PROCUREMENT_ERRORS[code as keyof typeof PROCUREMENT_ERRORS].message;
  }
  return (
    record.error?.message ??
    "Thao tác chưa thực hiện được. Bạn kiểm tra lại hoặc thử lại sau ít phút nhé."
  );
}

interface Props {
  record: QueueRecord;
  currentDish: PlannedDishDto | null | undefined;
  blocked: boolean;
  busy: boolean;
  onRetry: () => void;
  onDiscard: () => void;
}

export function RejectedOperation({
  record,
  currentDish,
  blocked,
  busy,
  onRetry,
  onDiscard,
}: Props) {
  const stale = record.error?.code === "ERR_STALE_PLANNED_DISH_VERSION";
  const canRetry =
    record.error?.code !== "ERR_NOT_HOUSEHOLD_MEMBER" &&
    (!stale || currentDish != null);
  return (
    <li className={styles.card} aria-busy={busy}>
      <h2>{record.label}</h2>
      <time dateTime={record.command.createdAt}>
        {new Date(record.command.createdAt).toLocaleString("vi-VN")}
      </time>
      <p>{reason(record)}</p>
      {stale ? (
        <p>
          {currentDish
            ? `Món hiện tại: ${currentDish.dishSnapshot.name}`
            : currentDish === null
              ? "Món này không còn trong Món sắp nấu. Bạn chỉ có thể bỏ thao tác này."
              : "Đang tải món hiện tại…"}
        </p>
      ) : null}
      <div className={styles.actions}>
        {canRetry ? (
          <button type="button" disabled={blocked || busy} onClick={onRetry}>
            {busy ? "Đang gửi…" : "Xác nhận thực hiện lại"}
          </button>
        ) : null}
        <button type="button" disabled={blocked || busy} onClick={onDiscard}>
          Bỏ thao tác này
        </button>
      </div>
    </li>
  );
}
