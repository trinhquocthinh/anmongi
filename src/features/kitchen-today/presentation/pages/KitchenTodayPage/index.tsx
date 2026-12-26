import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import type { HttpRequestFn } from "../../../../../shared/api/httpClient";
import {
  CardListSkeleton,
  InlineErrorAlert,
} from "../../../../../shared/components/QueryFeedback";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import {
  readRouteNotice,
  type RouteNotice,
} from "../../../../../shared/utils/routeNotice";
import { getVietnamTodayIso } from "../../../../pantry-lots/domain/pantryDates";
import { UseSoonStrip } from "../../../../pantry-lots/presentation/components/UseSoonStrip";
import { useKitchenToday } from "../../../application/useKitchenToday";
import { getVietnamGreeting } from "../../../domain/kitchenTodayMeta";
import { createKitchenTodayApi } from "../../../infrastructure/kitchenTodayApi";
import { DefrostReminderCard } from "../../components/DefrostReminderCard";
import styles from "./KitchenTodayPage.module.css";

const LOADING_LABEL = "Đang tải việc bếp hôm nay";

export interface KitchenTodayPageProps {
  request: HttpRequestFn;
  isReadOnly: boolean;
}

function NextDishCard({
  dish,
  isReadOnly,
  hasDefrostCard,
}: {
  dish: PlannedDishDto;
  isReadOnly: boolean;
  hasDefrostCard: boolean;
}) {
  return (
    <section className={ui.card} aria-label="Món sắp nấu kế tiếp">
      <h2 className={styles.sectionHeading}>Món sắp nấu kế tiếp</h2>
      <p className={styles.dishName}>{dish.dishSnapshot.name}</p>
      {!isReadOnly ? (
        <Link
          to={`/check-in/${encodeURIComponent(dish.id)}`}
          className={
            hasDefrostCard
              ? ui.secondaryControl
              : `${ui.primaryButton} ${styles.primaryLink}`
          }
        >
          Check-in đã nấu
        </Link>
      ) : null}
    </section>
  );
}

function TodayEmptyCard() {
  return (
    <section className={`${ui.card} ${styles.emptyCard}`}>
      <p className={styles.emptyText}>Hôm nay bếp nhà chưa có việc gấp.</p>
      <Link
        to="/planned-dishes"
        className={`${ui.primaryButton} ${styles.primaryLink}`}
      >
        Xem gợi ý & Chọn món
      </Link>
    </section>
  );
}

function TodayErrors({ today }: { today: ReturnType<typeof useKitchenToday> }) {
  if (today.isBothMainError) {
    return (
      <InlineErrorAlert error={today.reminderError} onRetry={today.retryMain} />
    );
  }
  if (today.reminderError) {
    return (
      <InlineErrorAlert
        error={today.reminderError}
        onRetry={today.retryReminder}
      />
    );
  }
  return today.queueError ? (
    <InlineErrorAlert error={today.queueError} onRetry={today.retryQueue} />
  ) : null;
}

function TodayMainContent({
  today,
  isReadOnly,
}: {
  today: ReturnType<typeof useKitchenToday>;
  isReadOnly: boolean;
}) {
  // Chưa biết có nhắc rã đông hay không thì chưa chọn được nút chính
  if (today.isReminderLoading) {
    return <CardListSkeleton count={2} label={LOADING_LABEL} />;
  }
  return (
    <>
      <TodayErrors today={today} />
      {today.reminder ? (
        <DefrostReminderCard
          reminder={today.reminder}
          isSubmitting={today.isMarkingDone}
          error={today.cardError}
          canRetry={today.canRetryCard}
          onMarkDone={() => void today.markDefrostDone()}
          onRetry={() => void today.markDefrostDone()}
        />
      ) : null}
      {today.nextDish ? (
        <NextDishCard
          dish={today.nextDish}
          isReadOnly={isReadOnly}
          hasDefrostCard={today.reminder !== null}
        />
      ) : null}
      {today.isQueueLoading ? (
        <CardListSkeleton
          count={today.reminder ? 1 : 2}
          label={LOADING_LABEL}
        />
      ) : null}
      {today.isEmpty ? <TodayEmptyCard /> : null}
    </>
  );
}

function useRouteNoticeBanner(): RouteNotice | null {
  const location = useLocation();
  const navigate = useNavigate();
  const [routeNotice] = useState<RouteNotice | null>(() =>
    readRouteNotice(location.state),
  );

  useEffect(() => {
    if (!readRouteNotice(location.state)) return;
    void navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location.pathname, location.search, location.state, navigate]);

  return routeNotice;
}

export function KitchenTodayPage({
  request,
  isReadOnly,
}: KitchenTodayPageProps) {
  const navigate = useNavigate();
  const routeNotice = useRouteNoticeBanner();
  const greetingRef = useRef<HTMLParagraphElement>(null);
  const focusGreeting = useCallback(() => {
    greetingRef.current?.focus();
  }, []);
  const api = useMemo(() => createKitchenTodayApi(request), [request]);
  const today = useKitchenToday(api, {
    isReadOnly,
    onFocusFallback: focusGreeting,
  });

  const statusText =
    today.status?.text ??
    (routeNotice?.tone === "success" ? routeNotice.text : null);
  const statusKey = today.status ? today.status.id : "route-notice";
  const topErrorText =
    today.topError ?? (routeNotice?.tone === "error" ? routeNotice.text : null);

  return (
    <div className={styles.page}>
      <p ref={greetingRef} tabIndex={-1} className={styles.greeting}>
        {getVietnamGreeting()}
      </p>
      {statusText ? (
        <p key={statusKey} role="status" className={ui.statusToast}>
          {statusText}
        </p>
      ) : null}
      {topErrorText ? (
        <div className={ui.actionAlert}>
          <p role="alert" className={ui.captionText}>
            {topErrorText}
          </p>
        </div>
      ) : null}
      <TodayMainContent today={today} isReadOnly={isReadOnly} />
      <UseSoonStrip
        items={today.useSoonItems}
        overflowCount={today.useSoonOverflowCount}
        todayIso={getVietnamTodayIso()}
        error={today.useSoonError}
        onRetry={today.retryUseSoon}
        onViewAll={() => void navigate("/pantry")}
      />
    </div>
  );
}
