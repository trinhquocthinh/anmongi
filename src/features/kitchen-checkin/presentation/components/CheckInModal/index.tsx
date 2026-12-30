import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import { useCallback, type RefObject } from "react";
import type { CheckInApi } from "../../../application/checkInPort";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import type { RouteNotice } from "../../../../../shared/utils/routeNotice";
import { usePlannedDishCheckIn } from "../../../application/usePlannedDishCheckIn";
import { CheckInFeedback } from "../CheckInFeedback";
import { CheckInLotChecklist } from "../CheckInLotChecklist";
import styles from "./CheckInModal.module.css";

const LOADING_LABEL = "Đang tải danh sách nguyên liệu";

export interface CheckInModalProps {
  plannedDishId: string | null;
  dishName?: string | undefined;
  api: CheckInApi;
  isReadOnly: boolean;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onComplete: (notice: RouteNotice) => void;
}

function CheckInFooter({
  checkIn,
  onClose,
  ctaLabel,
}: {
  checkIn: ReturnType<typeof usePlannedDishCheckIn>;
  onClose: () => void;
  ctaLabel: string;
}) {
  const isSubmitDisabled = checkIn.isSubmitting || checkIn.conflict !== null;
  return (
    <div className={styles.footer}>
      <button
        type="button"
        className={`${ui.secondaryControl} ${styles.cancelButton}`}
        disabled={checkIn.isSubmitting}
        onClick={onClose}
      >
        Để sau
      </button>
      <button
        type="button"
        className={`${ui.primaryButton} ${styles.submitButton}`}
        disabled={isSubmitDisabled}
        onClick={() => void checkIn.submit()}
      >
        {ctaLabel}
      </button>
    </div>
  );
}

function CheckInBody({
  preview,
  checkIn,
  onClose,
}: {
  preview: CheckInPreviewResponse;
  checkIn: ReturnType<typeof usePlannedDishCheckIn>;
  onClose: () => void;
}) {
  const { matchedOpenLots } = preview;
  const usedUpCount = matchedOpenLots.filter(
    ({ lot }) => checkIn.usedUpByLotId[lot.id],
  ).length;
  const ctaLabel =
    matchedOpenLots.length === 0
      ? "Xong"
      : usedUpCount > 0
        ? `Xong · Đóng ${usedUpCount} lô đã hết`
        : "Xong (mọi thứ vẫn còn)";

  const handleResetAll = () => {
    for (const { lot } of matchedOpenLots) {
      checkIn.setLotAction(lot.id, "REMAINING");
    }
  };

  return (
    <div className={styles.content}>
      <p className={styles.instruction}>
        Chạm vào nguyên liệu đã dùng hết (mặc định là Còn).
      </p>
      <CheckInFeedback checkIn={checkIn} styles={styles} />
      {matchedOpenLots.length === 0 ? (
        <section className={styles.emptyBox}>
          <p className={styles.bodyText}>
            Không có nguyên liệu nào trong Tủ lạnh cần cập nhật.
          </p>
        </section>
      ) : (
        <CheckInLotChecklist
          items={matchedOpenLots}
          usedUpByLotId={checkIn.usedUpByLotId}
          disabled={checkIn.isSubmitting}
          onSelect={checkIn.setLotAction}
          onResetAll={handleResetAll}
        />
      )}
      <CheckInFooter checkIn={checkIn} onClose={onClose} ctaLabel={ctaLabel} />
    </div>
  );
}

function CheckInModalContent({
  plannedDishId,
  dishName,
  api,
  isReadOnly,
  fallbackFocusRef,
  onClose,
  onComplete,
}: Omit<CheckInModalProps, "plannedDishId"> & { plannedDishId: string }) {
  const handleComplete = useCallback(
    (notice: RouteNotice) => {
      onComplete(notice);
      onClose();
    },
    [onClose, onComplete],
  );
  const checkIn = usePlannedDishCheckIn(api, plannedDishId, {
    isReadOnly,
    onNavigateToToday: handleComplete,
  });

  const resolvedTitle = checkIn.preview
    ? `Đã nấu xong ${checkIn.preview.plannedDish.dishSnapshot.name}?`
    : dishName
      ? `Đã nấu xong ${dishName}?`
      : "Check-in đã nấu";

  return (
    <BottomSheet
      open
      title={resolvedTitle}
      headerBadge="≤ 10 giây"
      preventClose={checkIn.isSubmitting}
      desktopVariant="modal"
      modalWidth="md"
      fallbackFocusRef={fallbackFocusRef}
      onClose={onClose}
    >
      {isReadOnly ? (
        <div className={styles.content}>
          <p className={styles.bodyText}>
            Tủ lạnh đang trong thời gian chờ xóa nên tạm thời không thể
            check-in.
          </p>
        </div>
      ) : checkIn.isPreviewLoading ? (
        <CardListSkeleton count={2} label={LOADING_LABEL} />
      ) : checkIn.preview ? (
        <CheckInBody
          preview={checkIn.preview}
          checkIn={checkIn}
          onClose={onClose}
        />
      ) : checkIn.previewError ? (
        <InlineErrorAlert
          error={checkIn.previewError}
          onRetry={checkIn.retryPreview}
        />
      ) : null}
    </BottomSheet>
  );
}

export function CheckInModal(props: CheckInModalProps) {
  if (!props.plannedDishId) return null;
  return <CheckInModalContent {...props} plannedDishId={props.plannedDishId} />;
}
