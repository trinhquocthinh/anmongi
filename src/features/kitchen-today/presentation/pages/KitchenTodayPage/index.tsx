import { OfflineQueueNotice } from "../../../../../shared/components/OfflineQueueNotice";
import { useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import { CardListSkeleton } from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { createCheckInApi } from "../../../../kitchen-checkin/infrastructure/checkInApi";
import { CheckInModal } from "../../../../kitchen-checkin/presentation/components/CheckInModal";
import { useKitchenToday } from "../../../application/useKitchenToday";
import { getVietnamGreeting } from "../../../domain/kitchenTodayMeta";
import { createKitchenTodayApi } from "../../../infrastructure/kitchenTodayApi";
import styles from "../../components/kitchenToday.module.css";
import { TodayBoard, TodayErrors } from "./TodayBoard";
import {
  useTodayCheckIn,
  useRouteNoticeBanner,
  getTodayNotices,
} from "./useTodayCheckIn";

const LOADING_LABEL = "Đang tải việc bếp hôm nay";

export interface KitchenTodayPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function TodayNotices({
  statusText,
  statusKey,
  topErrorText,
}: {
  statusText: string | null;
  statusKey: string | number;
  topErrorText: string | null;
}) {
  return (
    <>
      {statusText ? (
        <p key={statusKey} role="status" className={ui.statusToast}>
          {statusText}
        </p>
      ) : null}
      {topErrorText ? (
        <div className={`${ui.actionAlert} ${styles.topErrorAlert}`}>
          <p role="alert" className={ui.captionText}>
            {topErrorText}
          </p>
        </div>
      ) : null}
    </>
  );
}

function useTodayPageState(request: HttpRequestFn, isReadOnly: boolean) {
  const navigate = useNavigate();
  const routeNotice = useRouteNoticeBanner();
  const {
    checkInTarget,
    onOpenCheckIn,
    onCloseCheckIn,
    checkInNotice,
    onCompleteCheckIn,
  } = useTodayCheckIn();
  const greetingRef = useRef<HTMLParagraphElement>(null);
  const focusGreeting = useCallback(() => greetingRef.current?.focus(), []);
  const checkInApi = useMemo(() => createCheckInApi(request), [request]);
  const api = useMemo(() => createKitchenTodayApi(request), [request]);
  const today = useKitchenToday(api, {
    isReadOnly,
    onFocusFallback: focusGreeting,
  });
  const queuedDishIds = useMemo(
    () => new Set(today.queueItems.map((item) => item.dishId)),
    [today.queueItems],
  );
  const { activeStatus, statusText, topErrorText } = getTodayNotices(
    today,
    checkInNotice,
    routeNotice,
  );

  return {
    navigate,
    checkInTarget,
    onOpenCheckIn,
    onCloseCheckIn,
    checkInNotice,
    onCompleteCheckIn,
    greetingRef,
    checkInApi,
    today,
    queuedDishIds,
    activeStatus,
    statusText,
    topErrorText,
  };
}

export function KitchenTodayPage({
  request,
  isReadOnly,
}: KitchenTodayPageProps) {
  const {
    navigate,
    checkInTarget,
    onOpenCheckIn,
    onCloseCheckIn,
    checkInNotice,
    onCompleteCheckIn,
    greetingRef,
    checkInApi,
    today,
    queuedDishIds,
    activeStatus,
    statusText,
    topErrorText,
  } = useTodayPageState(request, isReadOnly);
  return (
    <div className={styles.page}>
      <OfflineQueueNotice />
      <p ref={greetingRef} tabIndex={-1} className={styles.srGreeting}>
        {getVietnamGreeting()}
      </p>
      <TodayNotices
        statusText={statusText}
        statusKey={activeStatus?.id ?? checkInNotice?.id ?? "route-notice"}
        topErrorText={topErrorText}
      />
      {today.isReminderLoading ? (
        <CardListSkeleton count={2} label={LOADING_LABEL} />
      ) : (
        <>
          <TodayErrors today={today} />
          <TodayBoard
            today={today}
            isReadOnly={isReadOnly}
            queuedDishIds={queuedDishIds}
            onViewAllPantry={() => void navigate("/pantry")}
            onOpenCheckIn={onOpenCheckIn}
          />
        </>
      )}
      <CheckInModal
        plannedDishId={checkInTarget?.id ?? null}
        dishName={checkInTarget?.dishName}
        api={checkInApi}
        isReadOnly={isReadOnly}
        fallbackFocusRef={greetingRef}
        onClose={onCloseCheckIn}
        onComplete={onCompleteCheckIn}
      />
    </div>
  );
}
