import { InlineErrorAlert } from "../../../../shared/components/QueryFeedback";
import ui from "../../../../shared/styles/kitchenUi.module.css";
import type {
  CheckInConflictState,
  usePlannedDishCheckIn,
} from "../../application/usePlannedDishCheckIn";

function CheckInConflictBox({
  conflict,
  isReloading,
  onReload,
  styles,
}: {
  styles: Record<string, string>;
  conflict: CheckInConflictState;
  isReloading: boolean;
  onReload: () => void;
}) {
  const latestName = conflict.latestDishName ?? conflict.viewingDishName;
  const latestServingsLabel =
    conflict.latestServings !== null
      ? ` · ${conflict.latestServings} phần`
      : "";

  return (
    <section
      className={`${ui.card} ${styles.conflictCard}`}
      aria-label="Bản cập nhật mới hơn"
    >
      <p role="alert" className={styles.conflictMessage}>
        {conflict.message}
      </p>
      {conflict.hasParsedDetails ? (
        <div className={styles.conflictDiff}>
          <p className={ui.captionText}>
            {`Đang xem: ${conflict.viewingDishName} · ${conflict.viewingServings} phần`}
          </p>
          <p className={ui.captionText}>
            {`Bản mới nhất: ${latestName}${latestServingsLabel}`}
          </p>
        </div>
      ) : null}
      <button
        type="button"
        className={ui.secondaryControl}
        disabled={isReloading}
        onClick={onReload}
      >
        {conflict.hasParsedDetails ? "Xem bản mới nhất" : "Tải lại"}
      </button>
    </section>
  );
}

export function CheckInFeedback({
  checkIn,
  styles,
}: {
  styles: Record<string, string>;
  checkIn: ReturnType<typeof usePlannedDishCheckIn>;
}) {
  return (
    <>
      {checkIn.previewError ? (
        <InlineErrorAlert
          error={checkIn.previewError}
          onRetry={checkIn.retryPreview}
        />
      ) : null}
      {checkIn.lotClosedMessage ? (
        <div className={ui.actionAlert}>
          <p role="alert" className={ui.captionText}>
            {checkIn.lotClosedMessage}
          </p>
        </div>
      ) : null}
      {checkIn.submitError ? (
        <InlineErrorAlert error={checkIn.submitError} />
      ) : null}
      {checkIn.conflict ? (
        <CheckInConflictBox
          styles={styles}
          conflict={checkIn.conflict}
          isReloading={checkIn.isReloadingConflict}
          onReload={() => void checkIn.reloadFromConflict()}
        />
      ) : null}
    </>
  );
}
