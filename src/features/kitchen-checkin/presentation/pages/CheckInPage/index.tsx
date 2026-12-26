import type { CheckInPreviewResponse } from "@trinhquocthinh/contracts";
import { useCallback, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import type { RouteNotice } from "../../../../../shared/utils/routeNotice";
import {
  usePlannedDishCheckIn,
  type CheckInConflictState,
} from "../../../application/usePlannedDishCheckIn";
import { createCheckInApi } from "../../../infrastructure/checkInApi";
import { CheckInLotChecklist } from "../../components/CheckInLotChecklist";
import styles from "./CheckInPage.module.css";

const LOADING_LABEL = "Đang tải danh sách nguyên liệu";

export interface CheckInPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function ReadOnlyNotice() {
  return (
    <section className={`${ui.card} ${styles.readOnlyCard}`}>
      <p className={styles.bodyText}>
        Bếp nhà đang trong thời gian chờ xóa nên tạm thời không thể check-in.
      </p>
      <Link to="/today" className={ui.secondaryControl}>
        Về Hôm nay
      </Link>
    </section>
  );
}

function CheckInConflictBox({
  conflict,
  isReloading,
  onReload,
}: {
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

function CheckInFeedback({
  checkIn,
}: {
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
          conflict={checkIn.conflict}
          isReloading={checkIn.isReloadingConflict}
          onReload={() => void checkIn.reloadFromConflict()}
        />
      ) : null}
    </>
  );
}

function CheckInLoadedView({
  preview,
  checkIn,
}: {
  preview: CheckInPreviewResponse;
  checkIn: ReturnType<typeof usePlannedDishCheckIn>;
}) {
  const { plannedDish, matchedOpenLots } = preview;
  const isSubmitDisabled = checkIn.isSubmitting || checkIn.conflict !== null;

  return (
    <>
      <header className={styles.header}>
        <h2 className={styles.heading}>
          {`Đã nấu xong ${plannedDish.dishSnapshot.name}?`}
        </h2>
        <p className={styles.instruction}>
          Mọi thứ mặc định là Còn — bạn chỉ cần chạm vào nguyên liệu đã hết
        </p>
      </header>
      <CheckInFeedback checkIn={checkIn} />
      {matchedOpenLots.length === 0 ? (
        <section className={ui.card}>
          <p className={styles.bodyText}>
            Không có lô nào trong Bếp nhà cần cập nhật.
          </p>
        </section>
      ) : (
        <CheckInLotChecklist
          items={matchedOpenLots}
          usedUpByLotId={checkIn.usedUpByLotId}
          disabled={checkIn.isSubmitting}
          onSelect={checkIn.setLotAction}
        />
      )}
      <div className={styles.stickyBar}>
        <button
          type="button"
          className={`${ui.primaryButton} ${styles.submitButton}`}
          disabled={isSubmitDisabled}
          onClick={() => void checkIn.submit()}
        >
          Xong
        </button>
      </div>
    </>
  );
}

export function CheckInPage({ request, isReadOnly }: CheckInPageProps) {
  const { plannedDishId = "" } = useParams();
  const navigate = useNavigate();
  const api = useMemo(() => createCheckInApi(request), [request]);
  const onNavigateToToday = useCallback(
    (notice: RouteNotice) => {
      void navigate("/today", { replace: true, state: notice });
    },
    [navigate],
  );
  const checkIn = usePlannedDishCheckIn(api, plannedDishId, {
    isReadOnly,
    onNavigateToToday,
  });

  if (isReadOnly) {
    return (
      <div className={styles.page}>
        <ReadOnlyNotice />
      </div>
    );
  }
  if (checkIn.isPreviewLoading) {
    return (
      <div className={styles.page}>
        <CardListSkeleton count={2} label={LOADING_LABEL} />
      </div>
    );
  }
  if (!checkIn.preview) {
    return (
      <div className={styles.page}>
        {checkIn.previewError ? (
          <InlineErrorAlert
            error={checkIn.previewError}
            onRetry={checkIn.retryPreview}
          />
        ) : null}
      </div>
    );
  }
  return (
    <div className={styles.page}>
      <CheckInLoadedView preview={checkIn.preview} checkIn={checkIn} />
    </div>
  );
}
