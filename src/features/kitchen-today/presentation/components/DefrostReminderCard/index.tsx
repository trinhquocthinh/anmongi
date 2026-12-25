import type { DefrostReminderDto } from "@trinhquocthinh/contracts";
import { Link } from "react-router";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { getErrorMessage } from "../../../../../shared/utils/errors/getErrorMessage";
import { formatDefrostReminderHeading } from "../../../domain/kitchenTodayMeta";
import styles from "./DefrostReminderCard.module.css";

export interface DefrostReminderCardProps {
  reminder: DefrostReminderDto;
  isSubmitting: boolean;
  error: unknown;
  canRetry: boolean;
  onMarkDone: () => void;
  onRetry: () => void;
}

export function DefrostReminderCard({
  reminder,
  isSubmitting,
  error,
  canRetry,
  onMarkDone,
  onRetry,
}: DefrostReminderCardProps) {
  return (
    <section className={`${ui.card} ${styles.card}`} aria-label="Nhắc rã đông">
      <h2 className={styles.heading}>
        {formatDefrostReminderHeading(reminder)}
      </h2>
      {error ? (
        <div className={`${ui.actionAlert} ${styles.alertRow}`}>
          <p role="alert" className={ui.captionText}>
            {getErrorMessage(error)}
          </p>
          {canRetry ? (
            <button
              type="button"
              className={ui.secondaryControl}
              aria-disabled={isSubmitting}
              onClick={onRetry}
            >
              Thử lại
            </button>
          ) : null}
        </div>
      ) : null}
      <div className={styles.actions}>
        <button
          type="button"
          className={ui.primaryButton}
          aria-disabled={isSubmitting}
          onClick={onMarkDone}
        >
          Đã lấy ra rã đông
        </button>
        <Link to="/planned-dishes" className={ui.secondaryControl}>
          Kéo món khác lên nấu trước
        </Link>
      </div>
    </section>
  );
}
