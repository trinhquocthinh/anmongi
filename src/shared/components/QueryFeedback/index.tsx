import ui from "../../styles/kitchenUi.module.css";
import { getErrorMessage } from "../../utils/errors/getErrorMessage";
import styles from "./QueryFeedback.module.css";

export function CardListSkeleton({
  count,
  label,
}: {
  count: number;
  label: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={styles.skeletonList}
    >
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={styles.skeletonCard} />
      ))}
    </div>
  );
}

export function InlineErrorAlert({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  return (
    <div className={`${ui.actionAlert} ${styles.alertRow}`}>
      <p role="alert" className={ui.captionText}>
        {getErrorMessage(error)}
      </p>
      {onRetry ? (
        <button type="button" className={ui.secondaryControl} onClick={onRetry}>
          Thử lại
        </button>
      ) : null}
    </div>
  );
}
